import Core
import SwiftUI

/// Settings' Connected apps, as the web's: every service's card under its
/// group, in the server's order as first seen (`StableOrder`: a refresh
/// never moves a card under the finger), the first one the member has to
/// act on open, and "More you can connect" over the services they don't
/// have. Connect opens the
/// service's own sign-in in the app (`ConnectionSignInSheet`); Disconnect
/// asks first. One read as the page shows and one after each write, and
/// while a sync runs, the web's poll (`connectionSyncPoll`); the last
/// answer kept paints the first frame.
struct ConnectedAppsView: View {
    let data: SettingsData
    /// The group's hint links to Streaming services, whose order it keeps
    let onOpenServices: () -> Void
    /// The idle card's How it works: a page over this one
    let onHowItWorks: () -> Void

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
    /// The order the cards were first drawn in, this visit
    @State private var firstSeen: [StableOrder.Item]

    /// `asked`: the card another place asked for (Home's sync note), open
    /// over the answer's own pick
    init(data: SettingsData, asked: String? = nil, onOpenServices: @escaping () -> Void, onHowItWorks: @escaping () -> Void) {
        self.data = data
        self.onOpenServices = onOpenServices
        self.onHowItWorks = onHowItWorks
        // The kept answer's pick, so its first frame already has it open
        _open = State(initialValue: asked ?? data.connectedApps?.opens)
        _picked = State(initialValue: asked != nil)
        _firstSeen = State(initialValue: data.connectedApps.map(Self.items) ?? [])
    }

    private static func items(_ page: ConnectedApps) -> [StableOrder.Item] {
        StableOrder.items(cards: page.cards.map(\.id), more: page.more)
    }

    /// A sign-in under way: the service and what its sign-in needs
    private struct Connecting: Identifiable {
        let card: ConnectionCard
        let signIn: ConnectionCard.SignIn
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
        .task(id: openDetailVersion) {
            guard let open else { return }
            if open == Self.plex {
                data.paintPlexDetail(model)
                await data.loadPlexDetail(model)
            } else {
                data.paintDetail(model, service: open)
                await data.loadConnectionDetail(model, service: open, joining: false)
            }
        }
        .onChange(of: running == nil) { wasNil, isNil in
            if !wasNil, isNil { model.connectionRunEnded() }
        }
        // Each answer's pick, the kept one's then the fresh one's, until
        // the member picks
        .onChange(of: data.connectedApps?.opens) { _, opens in
            if !picked { open = opens }
        }
        .onChange(of: data.connectedApps == nil, initial: true) {
            if firstSeen.isEmpty, let page = data.connectedApps { firstSeen = Self.items(page) }
        }
        // Full screen, over Settings' own sheet: one sheet at a time, and a
        // sign-in wants the room
        .fullScreenCover(item: $connecting) { connecting in
            ConnectionSignInSheet(
                service: connecting.card.id,
                signIn: connecting.signIn,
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
            if let words = card.disconnect {
                // The web's "Also remove from Your services" box, as the
                // dialog's two ways: its default first (ticked when the
                // service signed the member out)
                if words.remove.first {
                    Button(role: .destructive) { disconnect(card, removeFromServices: true) } label: { Text(verbatim: words.remove.confirm) }
                    Button(role: .destructive) { disconnect(card, removeFromServices: false) } label: { Text(verbatim: words.confirm) }
                } else {
                    Button(role: .destructive) { disconnect(card, removeFromServices: false) } label: { Text(verbatim: words.confirm) }
                    Button(role: .destructive) { disconnect(card, removeFromServices: true) } label: { Text(verbatim: words.remove.confirm) }
                }
            }
        } message: { card in
            Text(verbatim: card.disconnect?.message ?? "")
        }
    }

    @ViewBuilder
    private var content: some View {
        if let page = data.connectedApps {
            group(page, order: firstSeen.isEmpty ? Self.items(page) : firstSeen)
        } else if data.connectedAppsFailed {
            RetryLine(message: "\(String(localized: .connectedApps)) didn\u{2019}t load.") {
                await data.loadConnectedApps(model)
            }
        } else {
            group(.placeholder, order: Self.items(.placeholder))
                .placeholderState()
                .allowsHitTesting(false)
        }
    }

    private func group(_ page: ConnectedApps, order: [StableOrder.Item]) -> some View {
        let now = Date.now
        let cards = Dictionary(page.cards.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let items = StableOrder.arrange(Self.items(page), firstSeen: order)
        return VStack(alignment: .leading, spacing: Spacing.s32) {
            ConnectionsGroup(title: page.groups.streaming.title, hint: page.groups.streaming.hint, onOpenServices: onOpenServices) {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    ForEach(items, id: \.self) { item in
                        switch item {
                        case .divider:
                            ConnectionsDivider(title: page.words.more)
                        case let .card(id):
                            if let card = cards[id] { cardView(card, now: now) }
                        }
                    }
                }
            }
            // Plex's group; its card when its status could be read
            if let plex = page.plex {
                ConnectionsGroup(title: page.groups.mediaServer.title, note: page.groups.mediaServer.note) {
                    PlexCardView(
                        plex: plex,
                        detail: data.plexDetail,
                        isOpen: open == Self.plex,
                        now: now,
                        writer: PlexWriter(model: model, data: data, toast: toast, unreachable: page.words.unreachable),
                        onToggle: togglePlex
                    )
                }
            }
        }
        .recordsSnapshotFrame("connected-apps")
    }

    private func cardView(_ card: ConnectionCard, now: Date) -> some View {
        ConnectionCardView(
            card: card,
            detail: data.connectionDetails[card.id],
            isOpen: open == card.id,
            now: now,
            howItWorks: data.connectedApps?.howItWorks.open,
            canConnect: model.me != nil,
            syncing: syncing.contains(card.id),
            onToggle: { toggle(card) },
            onConnect: {
                guard let signIn = card.signIn else { return }
                connecting = Connecting(card: card, signIn: signIn)
            },
            onSyncNow: { scope in syncNow(card, scope: scope) },
            onHowItWorks: onHowItWorks,
            onDisconnect: {
                disconnecting = card
                isDisconnecting = true
            },
            onForget: { item in forget(item, card: card) },
            review: ConnectionReviewWriter(service: card.id, model: model, data: data, toast: toast, unreachable: data.connectedApps?.words.unreachable)
        )
    }

    /// The open card's detail: read as it opens, and again when its link
    /// changes or a run lands (`detailVersion`), never on every poll
    private var openDetailVersion: String? {
        guard let open else { return nil }
        if open == Self.plex { return data.connectedApps?.plex?.detailVersion ?? open }
        return data.connectedApps?.cards.first { $0.id == open }?.detailVersion ?? open
    }

    /// Plex's card in `open`: no service is called that
    private static let plex = "plex"

    private func togglePlex() {
        picked = true
        if open != Self.plex { data.paintPlexDetail(model) }
        withAnimation(.snappy(duration: 0.24)) {
            open = open == Self.plex ? nil : Self.plex
        }
    }

    private func toggle(_ card: ConnectionCard) {
        picked = true
        // The kept detail in the frame the card opens in
        if open != card.id { data.paintDetail(model, service: card.id) }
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
            failed(error)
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
                failed(error)
            }
        }
    }

    /// Disconnect, then the server's toast; Undo (when it also left Your
    /// services) puts it back where it stood
    private func disconnect(_ card: ConnectionCard, removeFromServices: Bool) {
        Task {
            do throws(LoadError) {
                let reply = try await model.disconnectConnection(card.id, removeFromServices: removeFromServices)
                // The toast as the write lands; the page reads on under it
                showToast(reply, card: card)
                await data.loadConnectedApps(model, joining: false)
                if reply.removedAt != nil { await data.loadServices(model) }
            } catch {
                failed(error)
            }
        }
    }

    /// Undo only when the answer offers it and says where the service stood
    private func showToast(_ reply: ConnectionDisconnected, card: ConnectionCard) {
        guard let label = reply.toast.undo, let at = reply.removedAt else {
            toast?.show(reply.toast.title, isError: false)
            return
        }
        toast?.show(reply.toast.title, isError: false, undoLabel: label) {
            await keep(card, at: at)
        }
    }

    /// Forget's row leaves at once and comes back, with the error, if the
    /// server refused (the web's `ServiceNotThisShow`)
    private func forget(_ item: ConnectionDetail.NotThisShow.Item, card: ConnectionCard) {
        guard let before = data.connectionDetails[card.id] else { return }
        data.forgot(item.seriesId, title: item.title, service: card.id)
        Task {
            do throws(LoadError) {
                try await model.forgetNotThisShow(card.id, seriesId: item.seriesId, title: item.title)
            } catch {
                data.restore(before, service: card.id)
                failed(error)
            }
        }
    }

    private func keep(_ card: ConnectionCard, at: Int) async {
        do throws(LoadError) {
            try await model.keepConnectionService(card.id, at: at)
            await data.loadConnectedApps(model, joining: false)
            await data.loadServices(model)
        } catch {
            failed(error)
        }
    }

    private func failed(_ error: LoadError) {
        if error.endedSession {
            toast?.showSignIn()
        } else if let words = data.connectedApps?.words.unreachable {
            toast?.show(words, isError: true)
        }
    }
}
