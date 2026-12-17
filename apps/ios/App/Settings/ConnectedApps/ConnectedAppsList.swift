import Core
import SwiftUI

/// Connected apps as passes (spec §1): Settings' page and the welcome's
/// connect step draw the same list. Connected services are passes in one
/// wallet, the rest rows under it; Plex under Media server. A row opens
/// the service's own sign-in in the app (`ConnectionSignInSheet`); once it
/// links, its pass is issued at once. Settings' front pass lifts to its
/// page (`lifted`: this list drawing that page alone). Disconnect asks
/// first. One read after each write (`reload`: the place's own answer),
/// and while a sync runs, the web's poll.
struct ConnectedAppsList: View {
    let content: ConnectionsContent
    let data: SettingsData
    /// The place's own answer read again
    let reload: () async -> Void
    /// The group's hint links to Streaming services, whose order it keeps
    /// The idle card's How it works
    let onHowItWorks: () -> Void
    /// The card another place asked for, scrolled to as the list shows
    private let asked: String?
    /// The pass whose page this list draws, alone (closed: pushed)
    private let lifted: String?
    /// The front pass's chevron: its page
    private let onOpenPass: (String) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Whose detail is read: the lifted pass's, or Plex's open card
    @State private var open: String?
    @State private var connecting: Connecting?
    @State private var disconnecting: ConnectionCard?
    @State private var isDisconnecting = false
    /// Sync now on its way, by service
    @State private var syncing: Set<String> = []
    /// The welcome's cards past `shown`, unfolded
    @State private var expanded = false
    /// A sign-in that just linked, its pass issued until the answer has it
    @State private var linking: String?
    /// The pass in front: the answer's pick until the member brings one forward
    @State private var front: String?
    /// Each first sync's How far back, as the member picked it
    @State private var picks: [String: SyncScopeChoice] = [:]

    /// `asked`: the card another place asked for (Home's sync note), open
    /// over the answer's own pick
    init(content: ConnectionsContent, data: SettingsData, asked: String? = nil, lifted: String? = nil, reload: @escaping () async -> Void, onHowItWorks: @escaping () -> Void = {}, onOpenPass: @escaping (String) -> Void = { _ in }) {
        self.content = content
        self.lifted = lifted
        self.onOpenPass = onOpenPass
        self.data = data
        self.reload = reload
        self.onHowItWorks = onHowItWorks
        self.asked = asked
        _open = State(initialValue: lifted)
        // Asked from Home's strip or note: that pass in front
        _front = State(initialValue: asked)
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
                if open == PassFace.plex {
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

    @ViewBuilder
    private var groups: some View {
        if let lifted {
            liftedPage(lifted, now: .now)
        } else {
            allGroups
        }
    }

    private var allGroups: some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: Spacing.s32) {
            // No wallet, no room for one: an empty stack still takes the
            // stack's spacing
            if frontPass != nil { passes(now: now) }
            ConnectionsGroup(title: streamingTitle) {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    ConnectionRows(rows: shownRows.map { card in PassRow(card: card, now: now, opens: opensPage(card)) { press(card) } })
                        // A poll lands on the passes; the rows below stay as drawn
                        .equatable()
                    if let unconnectable = content.unconnectable {
                        Text(verbatim: unconnectable)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    // Only while there is something past the fold
                    if let fold = content.fold, rowCards.count > fold.shown - passCards.count {
                        FoldPill(label: fold.words.more, openLabel: fold.words.fewer, expanded: $expanded.animation(reduceMotion ? nil : .snappy(duration: 0.24)), row: true)
                            // 8 under the rows, as the frames draw it
                            .padding(.top, Spacing.s8 - Spacing.s16)
                    }
                }
            }
            // Nothing connected yet: How it works in full under the
            // services (spec §1.8); after, its row at the wallet's end
            if let howItWorks = content.howItWorks, passCards.isEmpty, !plexIsPass {
                HowItWorksView(words: howItWorks, cards: content.cards)
            }
            // Plex's group while it isn't a pass: its row makes its URL
            if let plex = content.plex, !plexIsPass {
                ConnectionsGroup(title: content.groups.mediaServer.title, note: content.groups.mediaServer.note) {
                    ConnectionRows(rows: [PassRow(plex: plex, now: now) { createPlexURL(plex) }])
                        .equatable()
                }
                .recordsSnapshotFrame("plex-group")
            }
        }
        .passPrewarm(rowCards.first.map { PassFace(card: $0, now: now) })
        .recordsSnapshotFrame("connected-apps")
    }

    // MARK: Passes (Settings)

    /// Connected cards, as passes in the order they were connected, and
    /// the one whose sign-in just linked
    private var passCards: [ConnectionCard] {
        content.cards.filter { $0.state != .none || $0.id == linking }
    }

    private var rowCards: [ConnectionCard] {
        content.cards.filter { $0.state == .none && $0.id != linking }
    }

    /// Settings: "Streaming services" while nothing is connected, then
    /// "More you can connect"; the welcome keeps its title
    private var streamingTitle: String {
        passCards.isEmpty || content.context == .welcome ? content.groups.streaming.title : content.moreTitle
    }

    /// The rows; the welcome's folded past `shown`, which counts the
    /// step's every card, its passes first (the server's fold)
    private var shownRows: [ConnectionCard] {
        guard let fold = content.fold, !expanded else { return rowCards }
        return Array(rowCards.prefix(max(0, fold.shown - passCards.count)))
    }

    /// Plex is a pass once it has a URL
    private var plexIsPass: Bool {
        guard let plex = content.plex else { return false }
        return plex.state != .none && plex.create == nil
    }

    /// The passes' faces in the wallet's order (as they were connected);
    /// one the answer doesn't have yet, just linked, last
    private func faces(now: Date) -> [PassFace] {
        var faces = passCards.map { PassFace(card: $0, now: now, linking: $0.id == linking) }
        if plexIsPass, let plex = content.plex { faces.append(PassFace(plex: plex, now: now)) }
        let order = content.wallet.order
        return faces.sorted { (order.firstIndex(of: $0.id) ?? order.count) < (order.firstIndex(of: $1.id) ?? order.count) }
    }

    /// The pass in front: the member's pick (or the one just linked, until
    /// the answer read again has it), else the answer's, else the newest
    private var frontPass: String? {
        let ids = passCards.map(\.id) + (plexIsPass ? [PassFace.plex] : [])
        if let front, ids.contains(front) { return front }
        if let answer = content.wallet.front, ids.contains(answer) { return answer }
        return ids.last
    }

    @ViewBuilder
    private func passes(now: Date) -> some View {
        let cards = passCards
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let shown = frontPass {
                PassWallet(
                    faces: faces(now: now),
                    front: shown,
                    // The welcome has no page to lift to
                    chevron: content.context == .settings ? .right : .none,
                    issuing: linking.map { Set([$0]) } ?? [],
                    onFront: { id in front = id },
                    onOpen: content.context == .settings ? onOpenPass : nil,
                    onSlot: { id in
                        if let card = cards.first(where: { $0.id == id }) { connect(card) }
                    }
                ) { face in
                    if face.id == PassFace.plex, let plex = content.plex {
                        PlexPassBody(plex: plex, detail: data.plexDetail, now: now, writer: plexWriter)
                    } else if let card = cards.first(where: { $0.id == face.id }) {
                        PassZone(card: card, kind: PassZoneKind(card: card, linking: card.id == linking), now: now, pick: pickBinding(card.id)) {
                            syncNow(card, scope: picks[card.id])
                        }
                    }
                }
                if let howItWorks = content.howItWorks {
                    HowItWorksRow(label: howItWorks.open, action: onHowItWorks)
                }
            }
        }
    }

    /// The pass's page (spec §1.3, closed): the pass on top, lifted, then
    /// its sections, the card's own
    @ViewBuilder
    private func liftedPage(_ id: String, now: Date) -> some View {
        if id == PassFace.plex, let plex = content.plex {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                Pass(face: PassFace(plex: plex, now: now), depth: .lifted) {
                    PlexPassBody(plex: plex, detail: data.plexDetail, now: now, writer: plexWriter)
                }
                PlexPassBody(plex: plex, detail: data.plexDetail, now: now, writer: plexWriter, page: true)
            }
            .recordsSnapshotFrame("pass-page")
        } else if let card = content.cards.first(where: { $0.id == id }), card.state != .none {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                Pass(face: PassFace(card: card, now: now), depth: .lifted) {
                    PassZone(card: card, kind: PassZoneKind(card: card, linking: false), now: now, pick: pickBinding(card.id)) {
                        syncNow(card, scope: picks[card.id])
                    }
                }
                PassPage(
                    card: card,
                    detail: data.connectionDetails[card.id],
                    now: now,
                    syncing: syncing.contains(card.id),
                    pick: pickBinding(card.id),
                    onSyncNow: { scope in syncNow(card, scope: scope) },
                    onDisconnect: {
                        disconnecting = card
                        isDisconnecting = true
                    },
                    onForget: { item in forget(item, card: card) },
                    review: ConnectionReviewWriter(service: card.id, model: model, data: data, toast: toast, unreachable: content.unreachable)
                )
            }
            .recordsSnapshotFrame("pass-page")
        } else if let card = content.cards.first(where: { $0.id == id }), card.state == .none {
            notLinkedPage(card, now: now)
                .recordsSnapshotFrame("pass-page")
        }
    }

    /// A service not linked whose syncs remembered titles: its page is
    /// Connect and the titles they won't match again (the web's panel)
    private func notLinkedPage(_ card: ConnectionCard, now: Date) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            // The row it was opened from, standing still
            PassRowLabel(row: PassRow(card: card, now: now) {}, divider: false, chevron: false)
                .settingsCard()
            if let label = card.connect, card.signIn != nil {
                Button { connect(card) } label: { Text(verbatim: label) }
                    .buttonStyle(PrimaryCapsule(size: .pass, fullWidth: false))
            }
            if let list = data.connectionDetails[card.id]?.notThisShow {
                ConnectionNotThisShow(list: list, now: now) { item in forget(item, card: card) }
                    .transition(.opacity)
            }
        }
        .animation(.snappy(duration: 0.24), value: data.connectionDetails[card.id]?.notThisShow == nil)
    }

    /// A row's press: its sign-in, or (Settings) its page while its syncs
    /// remembered titles it won't match again
    private func press(_ card: ConnectionCard) {
        if opensPage(card) {
            onOpenPass(card.id)
        } else {
            connect(card)
        }
    }

    private func opensPage(_ card: ConnectionCard) -> Bool {
        content.context == .settings && card.state == .none && card.notThisShow > 0
    }

    private var plexWriter: PlexWriter {
        PlexWriter(model: model, toast: toast, unreachable: content.unreachable) { reply in
            data.plexWritten(reply)
            await reload()
        }
    }

    /// Plex's row: its URL is made and its pass issued, the toast saying so
    private func createPlexURL(_ plex: PlexCard) {
        guard let create = plex.create else { return }
        Task {
            _ = await plexWriter.create(said: create.toast)
        }
    }

    private func pickBinding(_ id: String) -> Binding<SyncScopeChoice?> {
        Binding { picks[id] } set: { picks[id] = $0 }
    }

    private func connect(_ card: ConnectionCard) {
        guard let signIn = card.signIn else { return }
        connecting = Connecting(card: card, signIn: signIn)
    }

    /// The open card's detail: read as it opens, and again when its link
    /// changes or a run lands (`detailVersion`), never on every poll
    private var openDetailVersion: String? {
        guard let open else { return nil }
        if open == PassFace.plex { return content.plex?.detailVersion ?? open }
        return content.cards.first { $0.id == open }?.detailVersion ?? open
    }

    // MARK: Writes

    /// The sign-in closed (its page's data went with it): a link reads the
    /// answer again; a session that ended under the link asks to sign in.
    private func ended(_ service: String, _ outcome: ConnectionSignIn.Outcome) {
        connecting = nil
        switch outcome {
        case .linked:
            // The card stays open on its first sync's How far back and
            // Sync now, as the web's opens on a link still to sync. In
            // Settings its pass is issued at once, "Connecting…" until
            // the answer read again has it
            withAnimation(PassMotion.hero) {
                linking = service
                front = service
            }
            Task {
                await reload()
                // The answer's front from here (the link is its newest
                // activity, so the pass stays where it is)
                withAnimation(PassMotion.move) {
                    linking = nil
                    if front == service { front = nil }
                }
            }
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
