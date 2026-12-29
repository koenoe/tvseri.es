import Core
import SwiftUI

/// Connected apps as passes: Settings' page and the welcome's connect step
/// draw the same list. Connected services are passes in one stack, the rest
/// rows under it; Plex under Media server. A row opens the service's own
/// sign-in in the app (`ConnectionSignInSheet`); once it links, its pass is
/// issued at once. A pass in Settings opens over the stack with its page
/// under it (`OpenedPassPage`). One read after each write (`reload`: the
/// place's own answer), and while a sync runs, the web's poll: this list's
/// alone, under an opened pass too.
struct ConnectedAppsList: View {
    let content: ConnectionsContent
    let data: SettingsData
    /// The place's own answer read again
    let reload: () async -> Void
    /// The card another place asked for, opened as the list shows
    private let asked: String?
    /// A pass pressed in the stack: its page
    private let onOpenPass: ((String) -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.passFlight) private var flight
    @Environment(\.redactionReasons) private var redaction
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.scenePhase) private var scenePhase
    @State private var wasBackgrounded = false
    @State private var hasGhostRows = false
    @State private var linking = ConnectionLinking()
    /// The welcome's cards past `shown`, unfolded
    @State private var expanded = false
    /// Tell me pressed here (the welcome)
    @State private var askPressed = false

    /// `asked`: the card another place asked for (Home's sync note)
    init(content: ConnectionsContent, data: SettingsData, asked: String? = nil, reload: @escaping () async -> Void, onOpenPass: ((String) -> Void)?) {
        self.content = content
        self.onOpenPass = onOpenPass
        self.data = data
        self.reload = reload
        self.asked = asked
    }

    private var writer: ConnectionWriter {
        ConnectionWriter(model: model, data: data, toast: toast, unreachable: content.unreachable, reduceMotion: reduceMotion, reload: reload)
    }

    private var askedIsPass: Bool {
        asked.map { asked in asked == PassFace.plex ? plexIsPass : passCards.contains { $0.id == asked } } ?? false
    }

    /// The earliest run under way, when one is
    private var running: Double? {
        content.cards.compactMap(\.sync?.running).min()
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.connectedAppsBody)
        #endif
        groups
            // Asked from elsewhere (Home's first sync), its pass opens. The
            // answer kept may be older than the link: it opens once the
            // fresh one has it (opening forgets the asking)
            .task(id: askedIsPass) {
                if askedIsPass, let asked { onOpenPass?(asked) }
            }
            // From here, not the stack: with nothing linked there is none
            .onChange(of: redaction.isGhost ? nil : passIDs, initial: true) { flight?.knows($1) }
            .onChange(of: scenePhase) { _, phase in
                if phase == .background {
                    wasBackgrounded = true
                } else if phase == .active, wasBackgrounded {
                    wasBackgrounded = false
                    Task { await reload() }
                }
            }
            .connectionSyncPoll(running: running) { await reload() }
            .onChange(of: running == nil) { wasNil, isNil in
                if !wasNil, isNil { model.connectionRunEnded() }
            }
            .modifier(ConnectionSignInCover(linking: $linking, done: content.done, writer: writer))
    }

    private var groups: some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: Spacing.s32) {
            // None connected, no room for them: an empty stack still takes
            // the stack's spacing
            if !passCards.isEmpty || plexIsPass { passes(now: now) }
            if !redaction.isGhost || hasGhostRows || passCards.isEmpty {
                belowTheStack(now: now)
                    .passGivesWay(drops: true)
            }
        }
        .task {
            // The page opens with the stack's ghosts alone: the rows' under
            // them two frames later, last on the page, so nothing moves
            guard redaction.isGhost else { return }
            try? await Task.sleep(for: .milliseconds(34))
            hasGhostRows = true
        }
        .passPrewarm((rowCards.first ?? passCards.first).map { PassFace(card: $0, now: now) }) {
            // The first pass's page, its parts as they'd open
            if content.context == .settings, let card = passCards.first {
                Pass(face: PassFace(card: card, now: now), place: .opened, onPress: {}) { zone(card.id, now: now) }
            }
        } blocks: {
            if content.context == .settings, let card = passCards.first {
                PassPage(card: card, detail: prewarmed(card), now: now, pick: .constant(nil), onDisconnect: {}, onForget: { _ in }, review: ConnectionReviewWriter(service: card.id, model: model, data: data, toast: nil, unreachable: content.unreachable))
                    .environment(\.passBlock, PassLook(card.colours).opened.block)
            }
        }
        .onAppear {
            // The bar's button is there before the first pass opens
            if content.context == .settings, flight?.bar.sync == nil { flight?.say(PassBarContent(sync: passCards.first.flatMap { $0.barSync(data, writer) })) }
        }
        .recordsSnapshotFrame("connected-apps")
    }

    /// The detail the unseen page is made with: marks, whatever the card has
    private func prewarmed(_ card: ConnectionCard) -> ConnectionDetail {
        var detail = ConnectionDetail.placeholder(of: card)
        detail.activity = .placeholder(week: nil)
        return detail
    }

    private func belowTheStack(now: Date) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s32) {
            if asksInARow, let asking {
                PushAskRow(about: .firstSync, ask: asking.ask, onAsk: askForMessages)
                    .passBlock("first-sync-ask", 0, rows: true)
                    .environment(\.passBlock, PassLook(asking.card.colours).opened.block)
                    .padding(.top, Spacing.s16 - Spacing.s32)
            }
            // Known before the answer: never a ghost
            if let howItWorks = content.howItWorks, !passCards.isEmpty || plexIsPass {
                HowItWorksRow(words: howItWorks, cards: content.cards)
                    .unredacted()
                    .recordsSnapshotFrame("how-it-works-row")
                    // The stack's own, 16 under it
                    .padding(.top, Spacing.s16 - Spacing.s32)
            }
            // Every service a pass: no heading over nothing, unless the
            // welcome names the ones that can't be connected
            if !rowCards.isEmpty || content.unconnectable != nil {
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
            }
            // Nothing connected yet: How it works in full under the
            // services (spec §1.8); after, its row at the stack's end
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
    }

    // MARK: Passes (Settings)

    /// Connected cards, as passes in the member's own order, and
    /// the one whose sign-in just linked
    private var passCards: [ConnectionCard] {
        content.cards.filter { $0.state != .none || $0.id == linking.linked }
    }

    private var rowCards: [ConnectionCard] {
        content.cards.filter { $0.state == .none && $0.id != linking.linked }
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

    /// The passes' faces in the stack's order (the member's own);
    /// one the answer doesn't have yet, just linked, last
    private func faces(now: Date) -> [PassFace] {
        passIDs.compactMap { id in
            if id == PassFace.plex { return content.plex.map { PassFace(plex: $0, now: now) } }
            guard let card = content.cards.first(where: { $0.id == id }) else { return nil }
            var face = data.face(card, now: now, linked: linking.linked)
            // Keep the review count on a pass without a page to open.
            if onOpenPass == nil, case .review = face.slot { face.slot = .none }
            if !asksInARow, let asking, asking.card.id == id { face.slot = .ask(asking.ask) }
            return face
        }
    }

    private var passIDs: [PassFace.ID] {
        let order = content.wallet.order
        return (passCards.map(\.id) + (plexIsPass ? [PassFace.plex] : []))
            .sorted { (order.firstIndex(of: $0) ?? order.count) < (order.firstIndex(of: $1) ?? order.count) }
    }

    private func passes(now: Date) -> some View {
        PassStack(
            faces: faces(now: now),
            issuing: linking.linked.map { Set([$0]) } ?? [],
            onOpen: onOpenPass,
            onSlot: { id in pressSlot(id) }
        ) { face in
            zone(face.id, now: now)
        }
    }

    private func zone(_ id: String, now: Date) -> some View {
        ConnectionZone(id: id, content: content, data: data, writer: writer, linked: linking.linked, now: now) { linking.connect($0) }
    }

    /// A pass's button: its sign-in again, or its page, To review right
    /// under it
    private func pressSlot(_ id: String) {
        guard let card = content.cards.first(where: { $0.id == id }) else { return }
        if !asksInARow, asking?.card.id == id { return askForMessages() }
        if card.reconnect != nil { return linking.connect(card) }
        guard let onOpenPass else { return }
        flight?.openReview(id)
        onOpenPass(id)
    }

    /// The welcome's ask, about the first sync under way
    private var asking: (card: ConnectionCard, ask: PushAsk)? {
        let ask = PushAsk(model.pushPermission, asked: askPressed)
        guard content.context == .welcome, ask != .gone,
              let card = passCards.first(where: { PushAskRow.About($0) == .firstSync })
        else { return nil }
        return (card, ask)
    }

    /// A row under the stack; on the pass itself where that would be under
    /// the screen's edge (the Duo closed and open wide)
    private var asksInARow: Bool { pose.tabBarAtFoot(windowSafeTop: windowSafeTop) }

    private func askForMessages() {
        askPressed = true
        Task { await model.askForNotifications() }
    }

    /// A row's press: its sign-in, or (Settings) its page while its syncs
    /// remembered titles it won't match again
    private func press(_ card: ConnectionCard) {
        if opensPage(card) {
            onOpenPass?(card.id)
        } else {
            linking.connect(card)
        }
    }

    private func opensPage(_ card: ConnectionCard) -> Bool {
        onOpenPass != nil && card.state == .none && card.notThisShow > 0
    }

    /// Plex's row: its URL is made and its pass issued, the toast saying so
    private func createPlexURL(_ plex: PlexCard) {
        guard let create = plex.create else { return }
        Task {
            _ = await writer.plex().create(said: create.toast)
        }
    }
}

extension View {
    /// The list on its stand-in answer: How it works stands, the rest
    /// pulses a group at a time, and VoiceOver hears one "Loading…".
    func connectionsGhost() -> some View {
        placeholderPage()
            .accessibilityElement(children: .ignore)
            .accessibilityHidden(false)
            .accessibilityLabel(Text(.loading))
    }
}
