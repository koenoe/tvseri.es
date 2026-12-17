import Core
import SwiftUI

/// The cards of Connected apps, as the web's `AppsAccordion` holds them:
/// Settings' page and the welcome's connect step draw the same list (the
/// welcome's `HistoryChromiumPanel` mirrors Settings 1:1). Every service's
/// card under Streaming services, Plex's under Media server; one open at a
/// time, the answer's pick first. Connect opens the service's own sign-in
/// in the app (`ConnectionSignInSheet`); Disconnect asks first. One read
/// after each write (`reload`: the place's own answer), and while a sync
/// runs, the web's poll.
struct ConnectedAppsList: View {
    let content: ConnectionsContent
    let data: SettingsData
    /// The place's own answer read again
    let reload: () async -> Void
    /// The group's hint links to Streaming services, whose order it keeps
    var onOpenServices: () -> Void = {}
    /// The idle card's How it works
    let onHowItWorks: () -> Void
    /// The card another place asked for, scrolled to as the list shows
    private let asked: String?

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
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
    /// The welcome's cards past `shown`, unfolded
    @State private var expanded = false
    /// No card pressed yet: the card that opened on its own may flash
    @State private var untouched = true
    @State private var flashed = false

    /// `asked`: the card another place asked for (Home's sync note), open
    /// over the answer's own pick
    init(content: ConnectionsContent, data: SettingsData, asked: String? = nil, reload: @escaping () async -> Void, onOpenServices: @escaping () -> Void = {}, onHowItWorks: @escaping () -> Void) {
        self.content = content
        self.data = data
        self.reload = reload
        self.onOpenServices = onOpenServices
        self.onHowItWorks = onHowItWorks
        self.asked = asked
        _open = State(initialValue: asked ?? content.opens)
        _picked = State(initialValue: asked != nil)
        _firstSeen = State(initialValue: Self.items(content))
    }

    /// Settings keeps its first order, "More you can connect" where it
    /// starts; the welcome's are Your services' order, never reranked
    private static func items(_ content: ConnectionsContent) -> [StableOrder.Item] {
        StableOrder.items(cards: content.cards.map(\.id), more: content.more)
    }

    /// A sign-in under way: the service and what its sign-in needs
    private struct Connecting: Identifiable {
        let card: ConnectionCard
        let signIn: ConnectionCard.SignIn
        var id: String { card.id }
    }

    /// The earliest run under way, when one is
    private var running: Double? {
        content.cards.compactMap(\.sync?.running).min()
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.connectedAppsBody)
        #endif
        ScrollViewReader { proxy in
            groups
                // Asked from elsewhere (Home's sync note), the card comes
                // into view under the page's header, open
                .task {
                    guard let asked else { return }
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.3)) {
                        proxy.scrollTo(asked, anchor: .top)
                    }
                }
        }
            .connectionSyncPoll(running: running) { await reload() }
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
            // Each answer's pick, until the member picks
            .onChange(of: content.opens) { _, opens in
                if !picked { open = opens }
            }
            // The welcome's pick past the fold unfolds to show it
            .onChange(of: open, initial: true) { _, open in
                guard let fold = content.fold, let open,
                      let index = content.cards.firstIndex(where: { $0.id == open }), index >= fold.shown else { return }
                expanded = true
            }
            // Full screen, over the place's own sheet: one sheet at a
            // time, and a sign-in wants the room
            .fullScreenCover(item: $connecting) { connecting in
                ConnectionSignInSheet(
                    service: connecting.card.id,
                    signIn: connecting.signIn,
                    done: content.done,
                    unreachable: content.unreachable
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

    private var groups: some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: Spacing.s32) {
            ConnectionsGroup(title: content.groups.streaming.title, hint: content.groups.streaming.hint, onOpenServices: onOpenServices) {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    ForEach(shownItems, id: \.self) { item in
                        switch item {
                        case .divider:
                            ConnectionsDivider(title: content.moreTitle)
                        case let .card(id):
                            if let card = content.cards.first(where: { $0.id == id }) {
                                cardView(card, now: now)
                                    .transition(.opacity.combined(with: .move(edge: .top)))
                            }
                        }
                    }
                    if let unconnectable = content.unconnectable {
                        Text(verbatim: unconnectable)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    if let fold = content.fold {
                        FoldPill(label: fold.words.more, openLabel: fold.words.fewer, expanded: $expanded.animation(reduceMotion ? nil : .snappy(duration: 0.24)), compact: true)
                            .frame(maxWidth: .infinity)
                    }
                }
            }
            // Plex's group; its card when its status could be read
            if let plex = content.plex {
                ConnectionsGroup(title: content.groups.mediaServer.title, note: content.groups.mediaServer.note) {
                    PlexCardView(
                        plex: plex,
                        detail: data.plexDetail,
                        isOpen: open == Self.plex,
                        now: now,
                        writer: PlexWriter(model: model, toast: toast, unreachable: content.unreachable) { reply in
                            data.plexWritten(reply)
                            await reload()
                        },
                        onToggle: togglePlex
                    )
                }
            }
        }
        .recordsSnapshotFrame("connected-apps")
    }

    /// The cards in order; the welcome's folded past `shown`
    private var shownItems: [StableOrder.Item] {
        let items = StableOrder.arrange(Self.items(content), firstSeen: firstSeen)
        guard let fold = content.fold, !expanded else { return items }
        return Array(items.prefix(fold.shown))
    }

    private func cardView(_ card: ConnectionCard, now: Date) -> some View {
        ConnectionCardView(
            card: card,
            detail: data.connectionDetails[card.id],
            isOpen: open == card.id,
            now: now,
            howItWorks: content.howItWorks.open,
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
            review: ConnectionReviewWriter(service: card.id, model: model, data: data, toast: toast, unreachable: content.unreachable)
        )
        .environment(\.needsYouFlash, open == card.id ? NeedsYouFlash(due: untouched && !flashed, end: { flashed = true }) : nil)
        .id(card.id)
    }

    /// The open card's detail: read as it opens, and again when its link
    /// changes or a run lands (`detailVersion`), never on every poll
    private var openDetailVersion: String? {
        guard let open else { return nil }
        if open == Self.plex { return content.plex?.detailVersion ?? open }
        return content.cards.first { $0.id == open }?.detailVersion ?? open
    }

    /// Plex's card in `open`: no service is called that
    private static let plex = "plex"

    private func toggle(_ card: ConnectionCard) {
        picked = true
        untouched = false
        // The kept detail in the frame the card opens in
        if open != card.id { data.paintDetail(model, service: card.id) }
        withAnimation(.snappy(duration: 0.24)) {
            open = open == card.id ? nil : card.id
        }
    }

    private func togglePlex() {
        picked = true
        untouched = false
        if open != Self.plex { data.paintPlexDetail(model) }
        withAnimation(.snappy(duration: 0.24)) {
            open = open == Self.plex ? nil : Self.plex
        }
    }

    // MARK: Writes

    /// The sign-in closed (its page's data went with it): a link reads the
    /// answer again; a session that ended under the link asks to sign in.
    private func ended(_ service: String, _ outcome: ConnectionSignIn.Outcome) {
        connecting = nil
        switch outcome {
        case .linked:
            // The card stays open on its first sync's How far back and
            // Sync now, as the web's opens on a link still to sync
            picked = true
            open = service
            Task { await reload() }
        case .cancelled:
            break
        case let .failed(error):
            failed(error)
        }
    }

    /// Sync now: the answer is read again, so the card shows the run, and
    /// the poll follows it from there.
    private func syncNow(_ card: ConnectionCard, scope: SyncScopeChoice?) {
        guard !syncing.contains(card.id) else { return }
        syncing.insert(card.id)
        Task {
            defer { syncing.remove(card.id) }
            do throws(LoadError) {
                try await model.syncConnection(card.id, scope: scope)
                await reload()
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
                // The toast as the write lands; the answer reads on under it
                showToast(reply, card: card)
                await reload()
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
            await reload()
            await data.loadServices(model)
        } catch {
            failed(error)
        }
    }

    private func failed(_ error: LoadError) {
        if error.endedSession {
            toast?.showSignIn()
        } else {
            toast?.show(content.unreachable, isError: true)
        }
    }
}
