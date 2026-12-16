import Core
import SwiftUI

/// Settings' Connected apps, as the web's: every service's card in the
/// server's order, the first one the member has to act on open, and "More
/// you can connect" over the services they don't have. Connect opens the
/// service's own sign-in in the app (`ConnectionSignInSheet`); Disconnect
/// asks first. One read as the page shows and one after each write; the
/// last answer kept paints the first frame.
struct ConnectedAppsView: View {
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    /// The open card: the answer's pick until the member picks one
    @State private var open: String?
    @State private var picked = false
    @State private var connecting: ConnectionCard?
    @State private var disconnecting: ConnectionCard?
    @State private var isDisconnecting = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .connectedApps), lede: data.connectedApps?.lede)
            content
        }
        .task {
            await data.loadConnectedApps(model)
            if !picked { open = data.connectedApps?.opens }
        }
        // Full screen, over Settings' own sheet: one sheet at a time, and a
        // sign-in wants the room
        .fullScreenCover(item: $connecting) { card in
            ConnectionSignInSheet(service: card.id, name: card.name, member: model.me?.id ?? "") { outcome in
                ended(card, outcome)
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
                    onToggle: { toggle(card) },
                    onConnect: { connecting = card },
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

    /// The sign-in closed: a link reads the page again; a close before the
    /// link forgets the store it made (awaited, so nothing of it is left).
    private func ended(_ card: ConnectionCard, _ outcome: ConnectionSignIn.Outcome) {
        connecting = nil
        let member = model.me?.id
        Task {
            switch outcome {
            case .linked:
                await data.loadConnectedApps(model, joining: false)
            case .cancelled:
                if let member { await ConnectionWebStore.forget(member: member, service: card.id) }
            case let .failed(error):
                if let member { await ConnectionWebStore.forget(member: member, service: card.id) }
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
                if let member = model.me?.id { await ConnectionWebStore.forget(member: member, service: card.id) }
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
