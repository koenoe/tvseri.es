import Core
import Observation

/// What Settings reads besides the member: the Streaming services page
/// (its row's line too), Your data's numbers, and the Passkeys page (read
/// as it opens: its row's line is static). Painted from the last
/// answer kept on the device, then read again; a failed read keeps what was
/// painted, and fails visibly only when there is nothing to paint. A
/// failure stands until an answer replaces it, so its card stays, busy,
/// while Try again reads (the web's `TryAgain`).
@MainActor
@Observable
final class SettingsData {
    var services: SettingsServices?
    private(set) var servicesFailed = false
    /// Streaming services' rows that can sync, read beside the page (its
    /// own answer: the welcome never waits on the member's links)
    private(set) var servicesSync: ServicesSync?
    /// The rows didn't load: every row is a plain one with ×, as the web's
    private(set) var servicesSyncFailed = false
    /// Connected apps changed since the rows were read (a link, a
    /// disconnect, Plex, a sync's run): they read again as the page shows
    private(set) var servicesSyncStale = false
    /// The member's passkeys; a write's answer replaces them.
    var passkeys: Passkeys?
    private(set) var passkeysFailure: PageFailure?
    /// Notifications' rows (its row's line too, once iOS allows them)
    private(set) var notifications: NotificationsPage?
    private(set) var notificationsFailure: PageFailure?
    /// Rows pressed, until the server's answer has them
    private var wantedKinds: [NotificationKind: Bool] = [:]
    @ObservationIgnored private var kindSaves: [NotificationKind: Task<Void, Never>] = [:]
    private(set) var counts: SettingsCounts?
    private(set) var countsFailure: PageFailure?
    /// Connected apps: the page, and its row's line (the web's menu streams
    /// it in), read as Settings opens: the page then opens on that answer.
    var connectedApps: ConnectedApps?
    private(set) var connectedAppsFailed = false
    /// Read fresh since Settings opened, so opening the page reads nothing
    private(set) var connectedAppsFresh = false
    /// Each opened card's detail (its activity, latest entry, Not this
    /// show), by service: kept while Settings is up, so a card folded and
    /// opened again paints at once
    private(set) var connectionDetails: [String: ConnectionDetail] = [:]
    /// Each first sync's How far back, as the member picked it, on its pass
    /// in the stack and opened alike
    var scopePicks: [String: SyncScopeChoice] = [:]
    /// Plex's open card's activity, kept the same way
    private(set) var plexDetail: PlexDetail?
    /// Opened passes whose detail didn't load and none is kept
    private(set) var failedDetails: Set<String> = []
    /// Sync now on its way, by service, on the pass and in the bar alike
    var syncing: Set<String> = []
    /// Entries still to review where the member settled some, until the
    /// card is read again
    private(set) var reviewLeft: [String: Int] = [:]
    /// The welcome's connect step (`GET /api/app/welcome/history`)
    private(set) var welcomeHistory: WelcomeHistory?
    private(set) var welcomeHistoryFailure: PageFailure?
    /// The member (`/me`) didn't load and none is kept: the profile says so
    /// with Try again (the web's `ProfilePage`), not a ghost for good.
    private(set) var meFailed = false
    @ObservationIgnored private var isRead = false
    /// Writes on their way to an opened card's lists, and those done: a read
    /// one of them overtook may not undo it
    @ObservationIgnored private var writes: [String: (under: Int, done: Int)] = [:]
    @ObservationIgnored private var appsReads = ReadOrder()
    @ObservationIgnored private var historyReads = ReadOrder()
    /// Set by Settings as it opens: a read's logos come into memory first.
    @ObservationIgnored var logos: ServiceLogoWarm?

    /// The answers kept in memory, for the first frame.
    func paint(_ model: AppModel) {
        if services == nil { services = model.cached(.settingsServices()) }
        if servicesSync == nil { servicesSync = model.cached(.servicesSync()) }
        if counts == nil { counts = model.cached(.settingsCounts) }
        if passkeys == nil { passkeys = model.cached(.passkeys) }
        if notifications == nil { notifications = model.cached(NotificationsPage.screen) }
        if connectedApps == nil { connectedApps = model.cached(ConnectedApps.connectedApps) }
    }

    /// Settings' last answers off the disk into memory, for `paint` to find:
    /// its lists, then Connected apps with each linked pass's own page. The
    /// network isn't asked
    static func keepAtHand(_ model: AppModel, logos: ServiceLogoWarm?) async {
        _ = await model.restore(.settingsServices())
        _ = await model.restore(.servicesSync())
        _ = await model.restore(.settingsCounts)
        _ = await model.restore(.passkeys)
        _ = await model.restore(NotificationsPage.screen)
        guard let apps = await model.restore(ConnectedApps.connectedApps) else { return }
        let linked = apps.cards.filter { $0.state != .none }
        for card in linked { _ = await model.restore(ConnectionDetail.screen(card.id)) }
        _ = await model.restore(PlexDetail.screen)
        await logos?(logos: linked.map(\.logo))
    }

    /// A card's kept detail, for the frame it opens in
    func paintDetail(_ model: AppModel, service: String) {
        if connectionDetails[service] == nil, let kept = model.cached(ConnectionDetail.screen(service)) {
            connectionDetails[service] = kept
        }
    }

    /// Once an opening: a form that takes over finds it read, or reads on
    /// where the one before it was cut short
    func load(_ model: AppModel) async {
        guard model.phase == .signedIn else {
            // Whoever signs in next is read for
            isRead = false
            return
        }
        guard !isRead else { return }
        async let services: Void = loadServices(model)
        async let sync: Void = loadServicesSync(model)
        async let counts: Void = loadCounts(model)
        async let me: Void = loadMe(model)
        async let apps: Void = loadConnectedApps(model)
        _ = await (services, sync, counts, me, apps)
        isRead = !Task.isCancelled
    }

    /// Reads the member when none is held (the app read it at launch).
    func loadMe(_ model: AppModel) async {
        guard model.me == nil else {
            meFailed = false
            return
        }
        await model.refresh()
        meFailed = model.phase == .signedIn && model.me == nil
    }

    func loadServices(_ model: AppModel) async {
        if services == nil, let kept = await model.restore(.settingsServices()) {
            await show(kept)
        }
        do {
            await show(try await model.load(.settingsServices()))
            servicesFailed = false
        } catch {
            // Cut short by a fold isn't failed: the next form reads on
            if !Task.isCancelled { servicesFailed = services == nil }
        }
    }

    /// The rows that can sync: the kept answer first, then the server's.
    /// After Connected apps changed, never a read that left before.
    func loadServicesSync(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        if servicesSync == nil { servicesSync = await model.restore(.servicesSync()) }
        let stale = servicesSyncStale
        do {
            let sync = try await model.load(.servicesSync(), joining: !stale)
            if stale { servicesSyncStale = false }
            if sync != servicesSync { servicesSync = sync }
            servicesSyncFailed = false
        } catch {
            if !Task.isCancelled { servicesSyncFailed = servicesSync == nil }
        }
    }

    /// What the rows follow changed (the region): the next read is fresh
    func servicesSyncChanged() {
        servicesSyncStale = true
    }

    /// As Streaming services shows: the rows read again only when
    /// Connected apps changed since (Settings read them as it opened)
    func refreshStaleServicesSync(_ model: AppModel) async {
        guard servicesSyncStale else { return }
        await loadServicesSync(model)
    }

    /// An answer, its logos warmed first (`ServiceLogoWarm`).
    private func show(_ next: SettingsServices) async {
        if next != services { await logos?(next) }
        services = next
    }

    func loadPasskeys(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        passkeysFailure = await model.loadPage(.passkeys, showing: passkeys, failed: passkeysFailure) { passkeys = $0 }
    }

    func loadNotifications(_ model: AppModel, joining: Bool = true) async {
        guard model.phase == .signedIn else { return }
        notificationsFailure = await model.loadPage(NotificationsPage.screen, showing: notifications, failed: notificationsFailure, joining: joining) {
            notifications = $0
        }
    }

    /// Whether the member hears about a row, a press on its way included
    func hears(_ row: NotificationsPage.Row) -> Bool {
        wantedKinds[row.id] ?? row.on
    }

    /// A row pressed: drawn at once and saved in the order pressed, so the
    /// server ends on the last; refused, the row is back as it was
    func setNotifications(_ kind: NotificationKind, on: Bool, _ model: AppModel, failed: @escaping (LoadError) -> Void) {
        wantedKinds[kind] = on
        let before = kindSaves[kind]
        kindSaves[kind] = Task {
            await before?.value
            // Pressed again meanwhile: that one is sent
            guard wantedKinds[kind] == on else { return }
            do throws(LoadError) {
                try await model.setNotifications(kind, on: on)
                await loadNotifications(model, joining: false)
                if wantedKinds[kind] == on, notifications?.rows.first(where: { $0.id == kind })?.on == on { wantedKinds[kind] = nil }
            } catch {
                guard wantedKinds[kind] == on else { return }
                wantedKinds[kind] = nil
                failed(error)
            }
        }
    }

    func loadCounts(_ model: AppModel) async {
        countsFailure = await model.loadPage(.settingsCounts, showing: counts, failed: countsFailure) { counts = $0 }
    }
}

extension SettingsData {
    /// Connected apps as it opens and after each of its writes (`joining:
    /// false`, never a read that left before the write landed).
    func loadConnectedApps(_ model: AppModel, joining: Bool = true) async {
        guard model.phase == .signedIn else { return }
        let read = appsReads.start()
        if connectedApps == nil, let kept = await model.restore(ConnectedApps.connectedApps) {
            await logos?(logos: kept.cards.map(\.logo))
            guard appsReads.accept(read) else { return }
            connectedApps = kept
        }
        // A write's read (`joining: false`): the services' rows follow it
        if !joining { servicesSyncStale = true }
        do {
            let page = try await model.loadConnectedApps(joining: joining)
            // An unchanged answer (a poll's 304) draws nothing
            if page != connectedApps {
                await logos?(logos: page.cards.map(\.logo))
            }
            guard appsReads.accept(read) else { return }
            if page != connectedApps { connectedApps = page }
            if !reviewLeft.isEmpty { reviewLeft = [:] }
            connectedAppsFailed = false
            connectedAppsFresh = true
        } catch {
            if !Task.isCancelled, appsReads.isCurrent(read) { connectedAppsFailed = connectedApps == nil }
        }
    }

    /// An opened card's detail: the kept answer first, then the server's.
    /// A failed read keeps what was painted, and says so only with nothing
    /// to keep.
    func loadConnectionDetail(_ model: AppModel, service: String, joining: Bool = true, landing: () async -> Void = {}) async {
        guard model.phase == .signedIn else { return }
        let screen = ConnectionDetail.screen(service)
        if connectionDetails[service] == nil, let kept = await model.restore(screen) {
            await landing()
            connectionDetails[service] = kept
        }
        let before = writes[service]?.done ?? 0
        var read = try? await model.loadConnectionDetail(service, joining: joining)
        guard !Task.isCancelled else { return }
        await landing()
        let held = connectionDetails[service]
        if let held, let written = writes[service], written.under > 0 || written.done != before {
            read = read?.keepingLists(of: held)
        }
        failed(service, read == nil && held == nil)
        // Emptied while Settings is up, To review keeps its end
        if let done = held?.review, done.isEmpty, read?.review == nil { read?.review = done }
        guard let read, read != held else { return }
        connectionDetails[service] = read
    }

    func paintPlexDetail(_ model: AppModel) {
        if plexDetail == nil { plexDetail = model.cached(PlexDetail.screen) }
    }

    func loadPlexDetail(_ model: AppModel, landing: () async -> Void = {}) async {
        guard model.phase == .signedIn else { return }
        if plexDetail == nil, let kept = await model.restore(PlexDetail.screen) {
            await landing()
            plexDetail = kept
        }
        let detail = try? await model.loadPlexDetail(joining: false)
        guard !Task.isCancelled else { return }
        await landing()
        failed(PassFace.plex, detail == nil && plexDetail == nil)
        guard let detail, detail != plexDetail else { return }
        plexDetail = detail
    }

    private func failed(_ id: String, _ failed: Bool) {
        guard failed != failedDetails.contains(id) else { return }
        if failed { failedDetails.insert(id) } else { failedDetails.remove(id) }
    }

    /// Disconnected: its pass leaves the stack before the answer has it as
    /// a row again
    func disconnected(_ service: String) {
        connectedApps?.cards.removeAll { $0.id == service }
        connectionDetails[service] = nil
    }

    /// A Plex write's answer: its card in place at once, on whichever
    /// answer holds it (the caller reads that again: Settings' row line
    /// follows Plex's state, "Plex waiting", "Plex paused")
    func plexWritten(_ reply: PlexReply) {
        guard let plex = reply.plex else { return }
        servicesSyncStale = true
        if connectedApps != nil { connectedApps?.plex = plex }
        if welcomeHistory != nil { welcomeHistory?.plex = plex }
    }

    /// The welcome's connect step: read as it shows and after each write
    func loadWelcomeHistory(_ model: AppModel, joining: Bool = true) async {
        guard model.phase == .signedIn else { return }
        let read = historyReads.start()
        let failure = await model.loadPage(WelcomeHistory.screen, showing: welcomeHistory, failed: welcomeHistoryFailure, joining: joining) {
            guard historyReads.accept(read) else { return }
            welcomeHistory = $0
            welcomeHistoryFailure = nil
        }
        if !Task.isCancelled, historyReads.isCurrent(read) { welcomeHistoryFailure = failure }
    }

    /// Forget took a row away: the kept detail without it, at once
    func forgot(_ seriesId: Int, title: String, service: String) {
        connectionDetails[service] = connectionDetails[service]?.forgetting(seriesId: seriesId, title: title)
    }

    /// A card's review list, changed in place (a fix, Skip, a page)
    func updateReview(_ service: String, _ change: (ConnectionReview) -> ConnectionReview) {
        guard let review = connectionDetails[service]?.review else { return }
        let next = change(review)
        connectionDetails[service]?.review = next
        if next.shownCount != reviewLeft[service] ?? review.shownCount { reviewLeft[service] = next.shownCount }
    }

    /// Forget was refused: the row comes back
    func restore(_ item: ConnectionDetail.NotThisShow.Item, from before: ConnectionDetail, service: String) {
        connectionDetails[service] = connectionDetails[service]?.restoring(item, from: before)
    }

    func startsWrite(_ service: String) { writes[service, default: (0, 0)].under += 1 }

    func endsWrite(_ service: String) {
        writes[service]?.under -= 1
        writes[service]?.done += 1
    }
}

/// Core's `ServicesEditor` reads and writes the page it holds.
extension SettingsData: ServicesPageHolding {}

/// A return from the background, a poll and a write can all read the same
/// page. An older read must never replace a newer one already shown. One that
/// failed showed nothing, so it only asks (`isCurrent`).
private struct ReadOrder {
    private var sent = 0
    private var shown = 0

    mutating func start() -> Int {
        sent += 1
        return sent
    }

    func isCurrent(_ read: Int) -> Bool { read >= shown }

    /// A read can show its cached and fresh answers in turn.
    mutating func accept(_ read: Int) -> Bool {
        guard isCurrent(read) else { return false }
        shown = read
        return true
    }
}
