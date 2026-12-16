import Core
import SwiftUI

/// Settings' Connected apps, as the web's: every service's card in the
/// server's order, the first one the member has to act on open, and "More
/// you can connect" over the services they don't have. Connect opens the
/// service's own sign-in in the app (`ConnectionSignInSheet`); Disconnect
/// asks first. One read as the page shows and one after each write, and
/// while a sync runs, the web's poll (`connectionSyncPoll`); the last
/// answer kept paints the first frame.
struct ConnectedAppsView: View {
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    /// The open card: the answer's pick until the member picks one
    @State private var open: String?
    @State private var picked = false
    @State private var connecting: Connecting?
    @State private var disconnecting: ConnectionCard?
    @State private var isDisconnecting = false
    /// Sync now on its way, by service
    @State private var syncing: Set<String> = []

    init(data: SettingsData) {
        self.data = data
        // The kept answer's pick, so its first frame already has it open
        _open = State(initialValue: data.connectedApps?.opens)
    }

    /// A sign-in under way: the service and what its sign-in needs
    private struct Connecting: Identifiable {
        let card: ConnectionCard
        let signIn: ConnectionCard.SignIn
        let web: ConnectionWebPage
        var id: String { card.id }
    }

    /// The earliest run under way, when one is
    private var running: Double? {
        data.connectedApps?.cards.compactMap(\.sync?.running).min()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .connectedApps), lede: data.connectedApps?.lede)
            content
        }
        // Settings read it as it opened (its row's line), or joins that read
        .task {
            guard !data.connectedAppsFresh else { return }
            await data.loadConnectedApps(model)
        }
        .connectionSyncPoll(running: running) {
            await data.loadConnectedApps(model, joining: false)
        }
        .onChange(of: running == nil) { wasNil, isNil in
            if !wasNil, isNil { model.connectionRunEnded() }
        }
        // Each answer's pick, the kept one's then the fresh one's, until
        // the member picks
        .onChange(of: data.connectedApps?.opens) { _, opens in
            if !picked { open = opens }
        }
        // Full screen, over Settings' own sheet: one sheet at a time, and a
        // sign-in wants the room
        .fullScreenCover(item: $connecting) { connecting in
            ConnectionSignInSheet(
                service: connecting.card.id,
                signIn: connecting.signIn,
                web: connecting.web,
                done: data.connectedApps?.words.done ?? "",
                unreachable: data.connectedApps?.words.unreachable ?? ""
            ) { outcome in
                ended(connecting.card.id, outcome)
            }
        }
        .confirmationDialog(
            Text(verbatim: disconnecting?.name ?? ""),
            isPresented: $isDisconnecting,
            titleVisibility: .visible,
            presenting: disconnecting
        ) { card in
            Button(role: .destructive) { disconnect(card) } label: {
                Text(verbatim: data.connectedApps?.words.disconnect.confirm ?? "")
            }
        } message: { _ in
            Text(verbatim: data.connectedApps?.words.disconnect.message ?? "")
        }
    }

    @ViewBuilder
    private var content: some View {
        if let page = data.connectedApps {
            cards(page)
        } else if data.connectedAppsFailed {
            RetryLine(message: "\(String(localized: .connectedApps)) didn\u{2019}t load.") {
                await data.loadConnectedApps(model)
            }
        } else {
            cards(.placeholder)
                .placeholderState()
                .allowsHitTesting(false)
        }
    }

    private func cards(_ page: ConnectedApps) -> some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            ForEach(Array(page.cards.enumerated()), id: \.element.id) { index, card in
                if index == page.more {
                    Text(verbatim: page.words.more)
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.top, Spacing.s12)
                        .accessibilityAddTraits(.isHeader)
                }
                ConnectionCardView(
                    card: card,
                    isOpen: open == card.id,
                    now: now,
                    disconnect: page.words.disconnect.label,
                    canConnect: model.me != nil,
                    syncing: syncing.contains(card.id),
                    onToggle: { toggle(card) },
                    onConnect: {
                        guard let signIn = card.signIn else { return }
                        connecting = Connecting(card: card, signIn: signIn, web: ConnectionWebPage(signIn: signIn))
                    },
                    onSyncNow: { scope in syncNow(card, scope: scope) },
                    onDisconnect: {
                        disconnecting = card
                        isDisconnecting = true
                    }
                )
            }
        }
        .recordsSnapshotFrame("connected-apps")
    }

    private func toggle(_ card: ConnectionCard) {
        picked = true
        withAnimation(.snappy(duration: 0.24)) {
            open = open == card.id ? nil : card.id
        }
    }

    // MARK: Writes

    /// The sign-in closed (its page's data went with it): a link reads the
    /// page again; a session that ended under the link asks to sign in.
    private func ended(_ service: String, _ outcome: ConnectionSignIn.Outcome) {
        connecting = nil
        switch outcome {
        case .linked:
            // The card stays open on its first sync's How far back and
            // Sync now, as the web's opens on a link still to sync
            picked = true
            open = service
            Task { await data.loadConnectedApps(model, joining: false) }
        case .cancelled:
            break
        case let .failed(error):
            if error.endedSession {
                toast?.showSignIn()
            } else if let words = data.connectedApps?.words.unreachable {
                toast?.show(words, isError: true)
            }
        }
    }

    /// Sync now: the page is read again, so the card shows the run, and the
    /// poll follows it from there.
    private func syncNow(_ card: ConnectionCard, scope: SyncScopeChoice?) {
        guard !syncing.contains(card.id) else { return }
        syncing.insert(card.id)
        Task {
            defer { syncing.remove(card.id) }
            do throws(LoadError) {
                try await model.syncConnection(card.id, scope: scope)
                await data.loadConnectedApps(model, joining: false)
            } catch {
                if error.endedSession {
                    toast?.showSignIn()
                } else if let words = data.connectedApps?.words.unreachable {
                    toast?.show(words, isError: true)
                }
            }
        }
    }

    private func disconnect(_ card: ConnectionCard) {
        Task {
            do throws(LoadError) {
                try await model.disconnectConnection(card.id)
                await data.loadConnectedApps(model, joining: false)
            } catch {
                if error.endedSession {
                    toast?.showSignIn()
                } else if let words = data.connectedApps?.words.unreachable {
                    toast?.show(words, isError: true)
                }
            }
        }
    }
}
