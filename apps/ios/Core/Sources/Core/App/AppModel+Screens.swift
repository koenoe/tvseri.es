import Foundation

extension AppModel {
    /// A screen's last answer kept on the device, for its first frame.
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        services.screens.stored(screen)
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

    /// Refreshes the shared Sign-In & error scenes from `/api/app/content/scenes`
    /// using conditional ETag/304 caching, keeping the cached or bundled fallback on error.
    public func refreshScenes() async {
        do {
            let fresh = try await load(.scenes)
            if fresh != scenes {
                scenes = fresh
            }
        } catch {
            // Keep cached or bundled fallback on transient outage.
        }
    }

    /// Records the latest known `SeriesMe` in the reactive in-memory cache and
    /// syncs the viewer's prompt suppression state when signed in.
    public func recordSeriesMe(_ me: SeriesMe, for seriesID: Int) {
        liveSeriesMe[seriesID] = me
        if phase == .signedIn {
            homeViewer.recordSeriesMe(me, for: seriesID)
            updateCircleHint { $0.record(me, seriesID: seriesID) }
        }
    }

    /// What `seriesID`'s page reserves for Your circle before the member's
    /// answer (`CircleRowHint`): nothing signed out or for another member.
    public func circleRowReserve(seriesID: Int) -> CircleRowHint.Reserve {
        guard phase == .signedIn, let member = me?.id else { return .nothing }
        return circleHint(for: member).reserve(seriesID: seriesID)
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

    private func circleHint(for member: String) -> CircleRowHint {
        if let circleHint, circleHint.u == member { return circleHint }
        let hint = CircleRowHint.load(member: member, from: defaults) ?? CircleRowHint(member: member)
        circleHint = hint
        return hint
    }

    private func updateCircleHint(_ change: (inout CircleRowHint) -> Void) {
        guard phase == .signedIn, let member = me?.id else { return }
        var hint = circleHint(for: member)
        let before = hint
        change(&hint)
        guard hint != before else { return }
        circleHint = hint
        hint.save(to: defaults)
    }

    /// Single mutation seam for every surface (`SeriesPage`, `SeriesContextMenu`,
    /// `HomeViewer`, `RemoteKeys`, `WatchlistCapsule`):
    /// 1. Optimistically patches `liveSeriesMe[id]` via `SeriesMutations.apply`
    ///    and publishes `.optimistic` with a unique mutation `UUID`.
    /// 2. Posts `command` to `POST /api/app/series/:id/marks` once the series'
    ///    earlier writes have answered (one ordered chain per series, the web's
    ///    `createChains`), saves the snapshot, and publishes `.committed(updated)`.
    /// 3. On failure, takes back only this write's change (the server's last
    ///    answer with the writes still pending on top) and publishes `.reverted`
    ///    with the same `UUID` so concurrent observers roll back only that mutation.
    @discardableResult
    public func applyMutation(
        _ id: Int,
        region: String = Locale.appRegion,
        mutationID: UUID = UUID(),
        newWatchedCount: Int? = nil,
        command: SeriesMarkCommand
    ) async throws(LoadError) -> SeriesMe {
        var writes = seriesWrites[id] ?? SeriesWrites(base: liveSeriesMe[id] ?? stored(.seriesMe(id, region: region)))
        let sent = writes.enqueue(.init(id: mutationID, command: command, newWatchedCount: newWatchedCount)) {
            do throws(LoadError) {
                return .success(try await self.markSeries(id, region: region, command: command))
            } catch {
                return .failure(error)
            }
        }
        seriesWrites[id] = writes
        if let live = writes.live {
            liveSeriesMe[id] = live
        }
        let optimisticEvent = SeriesMutation(id: mutationID, seriesID: id, command: command, stage: .optimistic)
        lastMutation = optimisticEvent
        homeViewer.handleMutation(optimisticEvent, model: self)

        let result = await sent.value
        settleWrite(mutationID, of: id, answer: try? result.get())
        switch result {
        case let .success(updated):
            let committedEvent = SeriesMutation(id: mutationID, seriesID: id, command: command, stage: .committed(updated))
            lastMutation = committedEvent
            homeViewer.handleMutation(committedEvent, model: self)
            profileStore.handleMutation(committedEvent)
            return updated
        case let .failure(error):
            let revertedEvent = SeriesMutation(id: mutationID, seriesID: id, command: command, stage: .reverted)
            lastMutation = revertedEvent
            homeViewer.handleMutation(revertedEvent, model: self)
            throw error
        }
    }

    /// Ends a write in its series' chain and shows what is left: the
    /// server's last answer with the writes still pending on top.
    private func settleWrite(_ mutationID: UUID, of id: Int, answer: SeriesMe?) {
        guard phase == .signedIn, var writes = seriesWrites[id] else { return }
        writes.settle(mutationID, answer: answer)
        if let live = writes.live {
            liveSeriesMe[id] = live
        } else {
            liveSeriesMe.removeValue(forKey: id)
        }
        seriesWrites[id] = writes.pending.isEmpty ? nil : writes
    }

    /// Low-level POST for one series mark command (saves the response snapshot).
    func markSeries(
        _ id: Int,
        region: String,
        command: SeriesMarkCommand
    ) async throws(LoadError) -> SeriesMe {
        do {
            let response = try await services.client.post(
                "/api/app/series/\(id)/marks",
                query: ["region": region],
                json: command
            )
            guard phase == .signedIn else {
                throw LoadError.api(.transport(.cancelled))
            }
            do {
                let decoded = try JSONDecoder().decode(SeriesMe.self, from: response.body)
                services.screens.save(response, for: .seriesMe(id, region: region))
                return decoded
            } catch {
                throw LoadError.undecodable
            }
        } catch let error as APIError {
            await handle(error)
            throw LoadError.api(error)
        } catch let error as LoadError {
            throw error
        } catch {
            throw LoadError.undecodable
        }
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
            try await services.client.post("/api/app/u/\(Self.handleKey(username))/follow")
        }
    }

    /// Unfollows a member (`DELETE /api/app/u/[username]/follow`).
    public func unfollow(username: String) async throws(LoadError) -> ProfileFollowResult {
        try await sendProfileRequest(ProfileFollowResult.self) {
            try await services.client.delete("/api/app/u/\(Self.handleKey(username))/follow")
        }
    }

    /// Applies a Library multi-select batch action (`POST /api/app/me/library/bulk`).
    public func applyBulkLibrary(
        action: ProfileLibrary.BulkActionKind,
        seriesIds: [Int]
    ) async throws(LoadError) -> ProfileBulkResult {
        struct Payload: Encodable {
            let action: ProfileLibrary.BulkActionKind
            let seriesIds: [Int]
        }
        let result = try await sendProfileRequest(ProfileBulkResult.self) {
            try await services.client.post(
                "/api/app/me/library/bulk",
                json: Payload(action: action, seriesIds: seriesIds)
            )
        }
        settleBulk(action, seriesIds: seriesIds, complete: result.updatedCount == seriesIds.count)
        return result
    }

    /// What a bulk write (the Library's bar, Overview's Stop all) changed,
    /// for every other screen: each series' own answer, then Home, which
    /// reloads as after any write. The answer doesn't say which series a
    /// partial write skipped, so then their answers are dropped and read
    /// again where they show.
    private func settleBulk(_ action: ProfileLibrary.BulkActionKind, seriesIds: [Int], complete: Bool) {
        let command: SeriesMarkCommand? = switch action {
        case .favouritesAdd: .setInList(list: .favorites, value: true)
        case .favouritesRemove: .setInList(list: .favorites, value: false)
        case .watchlistRemove: .setInList(list: .watchlist, value: false)
        case .stop: .prefs(.init(paused: .some("stop")))
        case .resume: .prefs(.init(paused: .some("keep")))
        case .unknown: nil
        }
        for id in seriesIds {
            if complete, let command, var me = liveSeriesMe[id] {
                SeriesMutations.apply(command, to: &me)
                liveSeriesMe[id] = me
            } else {
                liveSeriesMe.removeValue(forKey: id)
            }
            // The kept answer predates the write.
            services.screens.remove(.seriesMe(id))
        }
        homeViewer.scheduleReloadAfterWrite(model: self)
    }

    /// Saves the owner's streaming services (`PUT /api/app/me/watch-providers`).
    public func saveWatchProviders(_ providerIds: [Int]) async throws(LoadError) -> ProfileWatchProvidersResult {
        struct Payload: Encodable {
            let providerIds: [Int]
        }
        return try await sendProfileRequest(ProfileWatchProvidersResult.self) {
            try await services.client.put(
                "/api/app/me/watch-providers",
                json: Payload(providerIds: providerIds)
            )
        }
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
                "/api/app/u/\(Self.handleKey(username))/social/\(kind.rawValue)",
                queryItems: queryItems
            )
        }
    }

    private func sendProfileRequest<Value: Decodable>(
        _ type: Value.Type,
        _ work: () async throws -> APIResponse
    ) async throws(LoadError) -> Value {
        do {
            let response = try await work()
            guard phase == .signedIn else {
                throw LoadError.api(.transport(.cancelled))
            }
            return try JSONDecoder().decode(type, from: response.body)
        } catch let error as APIError {
            await handle(error)
            throw LoadError.api(error)
        } catch let error as LoadError {
            throw error
        } catch {
            throw LoadError.undecodable
        }
    }

    private static func handleKey(_ raw: String) -> String {
        raw.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
    }
}
