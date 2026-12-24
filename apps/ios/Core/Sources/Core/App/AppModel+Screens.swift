import Foundation

extension AppModel {
    /// A screen's last answer kept on the device, read on the caller's
    /// thread: only before the first frame (`ScreenLoader.stored(_:)`).
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        services.screens.stored(screen)
    }

    /// A screen's last answer if it's in memory: for a view's body.
    public func cached<Value>(_ screen: Screen<Value>) -> Value? {
        services.screens.cached(screen)
    }

    /// A screen's last answer kept on the device, read off the main thread
    /// and kept in memory for `cached(_:)`.
    public func restore<Value>(_ screen: Screen<Value>) async -> Value? {
        await services.screens.restore(screen)
    }

    /// A screen's current answer. A 426 or an ended session reaches the
    /// model's one handler (Update, or signed out) as from any other screen;
    /// the screen keeps what it painted for every other failure. `joining:
    /// false` is for a reload after a write (`ScreenLoader.load(_:joining:)`).
    public func load<Value>(_ screen: Screen<Value>, joining: Bool = true) async throws(LoadError) -> Value {
        do {
            return try await services.screens.load(screen, joining: joining)
        } catch {
            if case let .api(api) = error { await handle(api) }
            throw error
        }
    }

    /// A page drawn from one answer: the device's copy while nothing is
    /// drawn, then the server's, each handed to `show` only when it differs
    /// from what's drawn. Its failure when the page has nothing to draw and
    /// the read failed, or `.notFound` whatever is drawn (gone on the
    /// server: the kept copy is dropped with it); a read called off (the
    /// page left: a tab switch, a push) is no failure, so the page keeps the
    /// `last` one it says, and asks again when it's back.
    public func loadPage<Value: Equatable>(
        _ screen: Screen<Value>,
        showing drawn: Value?,
        failed last: PageFailure? = nil,
        show: (Value) -> Void
    ) async -> PageFailure? {
        var drawn = drawn
        if drawn == nil, let kept = await restore(screen) {
            drawn = kept
            show(kept)
        }
        do throws(LoadError) {
            let fresh = try await load(screen)
            if fresh != drawn {
                show(fresh)
            }
            return nil
        } catch {
            if error.isCancellation { return last }
            let failure = PageFailure(error)
            return drawn == nil || failure == .notFound ? failure : nil
        }
    }

    /// Refreshes the shared Sign-In & error scenes from `/api/app/content/scenes`
    /// using conditional ETag/304 caching, keeping the cached or bundled fallback on error.
    public func refreshScenes() async {
        guard let fresh = try? await load(.scenes), fresh != scenes else { return }
        scenes = fresh
    }

    /// Reads the server's config again; on a failure the last one stays.
    public func refreshConfig() async {
        guard let fresh = try? await load(.config), fresh != config else { return }
        config = fresh
    }

    /// What `seriesID`'s page reserves for Your circle before the member's
    /// answer (`CircleRowHint`): nothing signed out or for another member.
    public func circleRowReserve(seriesID: Int) -> CircleRowHint.Reserve {
        guard phase == .signedIn, let member = me?.id else { return .nothing }
        return hint(\.circleHint, for: member).reserve(seriesID: seriesID)
    }

    /// The member's own following count, from their profile or Circle.
    public func recordFollowing(count: Int) {
        updateCircleHint { $0.recordFollowing(count: count) }
    }

    /// A follow or unfollow the member made: following someone is known; after
    /// an unfollow the count isn't, until their profile says it again.
    public func recordFollowChange(following: Bool) {
        updateCircleHint { $0.followsNobody = following ? false : nil }
    }

    /// The lanes `username`'s overview had here last, to shape its
    /// placeholder; nil when it hasn't been seen.
    public func lastLanes(of username: String) -> ProfileLanesHint.Lanes? {
        guard phase == .signedIn, let member = me?.id else { return nil }
        return hint(\.lanesHint, for: member).lanes(of: username)
    }

    func recordLanes(_ overview: ProfileOverview, username: String) {
        updateHint(\.lanesHint) { $0.record(overview, username: username) }
    }

    private func hint<Hint: MemberHint>(_ held: ReferenceWritableKeyPath<AppModel, Hint?>, for member: String) -> Hint {
        if let hint = self[keyPath: held], hint.u == member { return hint }
        let hint = Hint.load(member: member, from: defaults) ?? Hint(member: member)
        self[keyPath: held] = hint
        return hint
    }

    /// Changes the member's hint and keeps it when it changed; the store's
    /// series (`SeriesStore.onMe`) and the profile's reads feed it.
    func updateCircleHint(_ change: (inout CircleRowHint) -> Void) {
        updateHint(\.circleHint, change)
    }

    private func updateHint<Hint: MemberHint>(_ held: ReferenceWritableKeyPath<AppModel, Hint?>, _ change: (inout Hint) -> Void) {
        guard phase == .signedIn, let member = me?.id else { return }
        var hint = hint(held, for: member)
        let before = hint
        change(&hint)
        guard hint != before else { return }
        self[keyPath: held] = hint
        hint.save(to: defaults)
    }

    /// A page on the website the app talks to, for Share.
    public func webURL(_ path: String) -> URL? {
        var components = URLComponents()
        components.scheme = "https"
        components.host = services.callbackHost
        components.path = path
        return components.url
    }

    // MARK: - Profile Reads & Mutations

    /// Follows a member (`POST /api/app/u/[username]/follow`).
    public func follow(username: String) async throws(LoadError) -> ProfileFollowResult {
        try await sendProfileRequest(ProfileFollowResult.self) {
            try await services.client.post("/api/app/u/\(username.handleKey)/follow")
        }
    }

    /// Unfollows a member (`DELETE /api/app/u/[username]/follow`).
    public func unfollow(username: String) async throws(LoadError) -> ProfileFollowResult {
        try await sendProfileRequest(ProfileFollowResult.self) {
            try await services.client.delete("/api/app/u/\(username.handleKey)/follow")
        }
    }

    /// Applies a Library multi-select batch action (`POST /api/app/me/library/bulk`).
    /// `addedAt`: each series' date on its list, by id, for a re-add (Undo).
    public func applyBulkLibrary(
        action: ProfileLibrary.BulkActionKind,
        seriesIds: [Int],
        addedAt: [Int: Int] = [:]
    ) async throws(LoadError) -> ProfileBulkResult {
        struct Payload: Encodable {
            let action: ProfileLibrary.BulkActionKind
            /// Keyed by id as a string, as the route reads it; left out when empty.
            let addedAt: [String: Int]?
            let seriesIds: [Int]
        }
        let dates = addedAt.filter { seriesIds.contains($0.key) }
        let payload = Payload(
            action: action,
            addedAt: dates.isEmpty ? nil : Dictionary(uniqueKeysWithValues: dates.map { (String($0.key), $0.value) }),
            seriesIds: seriesIds
        )
        let result = try await sendProfileRequest(ProfileBulkResult.self) {
            try await services.client.post("/api/app/me/library/bulk", json: payload)
        }
        settleBulk(action, seriesIds: seriesIds, saved: result.done(of: seriesIds) ?? [])
        return result
    }

    /// What a bulk write (the Library's bar, Overview's Stop all) changed,
    /// for every other screen: each series in the store, then Home, which
    /// reads its lanes again (the answer places no series). `saved` are the
    /// series the answer says it changed; every series' kept answer is
    /// dropped and read again where it shows.
    private func settleBulk(_ action: ProfileLibrary.BulkActionKind, seriesIds: [Int], saved: [Int]) {
        let command: SeriesMarkCommand? = switch action {
        case .favouritesAdd: .setInList(list: .favorites, value: true)
        case .favouritesRemove: .setInList(list: .favorites, value: false)
        case .watchlistAdd: .setInList(list: .watchlist, value: true)
        case .watchlistRemove: .setInList(list: .watchlist, value: false)
        case .stop: .prefs(.init(paused: .some("stop")))
        case .resume: .prefs(.init(paused: .some("keep")))
        case .unstop: .prefs(.init(paused: .null))
        case .unknown: nil
        }
        if let command, !saved.isEmpty {
            seriesStore.bulkSaved(command, seriesIds: saved)
        }
        for id in seriesIds {
            // The kept answer predates the write.
            services.screens.remove(.seriesMe(id))
        }
        profileStore.notifyBulk()
        homeViewer.scheduleReloadAfterWrite(model: self)
    }

    /// Saves the owner's streaming services (`PUT /api/app/me/watch-providers`).
    public func saveWatchProviders(
        _ providerIds: [Int],
        region: String = Locale.appRegion
    ) async throws(LoadError) -> ProfileWatchProvidersResult {
        struct Payload: Encodable {
            let providerIds: [Int]
        }
        // Where the phone is: with no saved country, the server names the
        // picks from that region's list, the one the screens listed them from
        let code = Locale.regionCode(region)
        let result = try await sendProfileRequest(ProfileWatchProvidersResult.self) {
            try await services.client.put(
                "/api/app/me/watch-providers",
                query: ["region": code],
                json: Payload(providerIds: providerIds)
            )
        }
        recordSavedServices(result, region: code)
        return result
    }

    /// Loads one series' Season ledger (`GET /api/app/me/ledger/[id]`).
    public func loadLedger(seriesID: Int) async throws(LoadError) -> ProfileLedger {
        try await sendProfileRequest(ProfileLedger.self) {
            try await services.client.get("/api/app/me/ledger/\(seriesID)")
        }
    }

    /// Loads a paginated visitor followers/following sheet (`GET /api/app/u/[username]/social/[type]`).
    public func loadSocialPage(
        username: String,
        kind: ProfileSocialKind,
        cursor: String? = nil
    ) async throws(LoadError) -> ProfileSocialPage {
        let queryItems = cursor.map { [URLQueryItem(name: "cursor", value: $0)] } ?? []
        return try await sendProfileRequest(ProfileSocialPage.self) {
            try await services.client.get(
                "/api/app/u/\(username.handleKey)/social/\(kind.rawValue)",
                queryItems: queryItems
            )
        }
    }

    /// One member's request, its answer decoded off the main thread and
    /// handed over only while the session still stands; `keeping` a screen,
    /// it is that screen's stored answer from then on.
    func sendProfileRequest<Value: Decodable & Sendable>(
        _ type: Value.Type,
        keeping screen: Screen<Value>? = nil,
        _ work: () async throws -> APIResponse
    ) async throws(LoadError) -> Value {
        do {
            let response = try await work()
            guard phase == .signedIn else {
                throw LoadError.api(.transport(.cancelled))
            }
            let decoded = await decodeOffMain(type, from: response.body)
            // The session may have ended while the answer was decoded.
            guard phase == .signedIn else {
                throw LoadError.api(.transport(.cancelled))
            }
            let value = try decoded.get()
            if let screen { services.screens.save(response, for: screen) }
            return value
        } catch let error as APIError {
            await handle(error)
            throw LoadError.api(error)
        } catch let error as LoadError {
            throw error
        } catch {
            throw LoadError.undecodable
        }
    }
}
