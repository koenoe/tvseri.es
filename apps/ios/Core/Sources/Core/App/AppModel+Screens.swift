import Foundation

extension AppModel {
    /// A screen's last answer kept on the device, for its first frame.
    public func stored<Value>(_ screen: Screen<Value>) -> Value? {
        services.screens.stored(screen)
    }

    /// A screen's current answer. A 426 or an ended session reaches the
    /// model's one handler (Update, or signed out) as from any other screen;
    /// the screen keeps what it painted for every other failure.
    public func load<Value>(_ screen: Screen<Value>) async throws(LoadError) -> Value {
        do {
            return try await services.screens.load(screen)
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
        }
    }

    /// Single mutation seam for every surface (`SeriesPage`, `SeriesContextMenu`,
    /// `HomeViewer`, `RemoteKeys`, `WatchlistCapsule`):
    /// 1. Optimistically patches `liveSeriesMe[id]` via `SeriesMutations.apply`
    ///    and publishes `.optimistic` with a unique mutation `UUID`.
    /// 2. Posts `command` to `POST /api/app/series/:id/marks`, saves the snapshot,
    ///    and publishes `.committed(updated)` with the same `UUID`.
    /// 3. On failure, restores the prior `SeriesMe` and publishes `.reverted`
    ///    with the same `UUID` so concurrent observers roll back only that mutation.
    @discardableResult
    public func applyMutation(
        _ id: Int,
        region: String = Locale.current.region?.identifier ?? "US",
        mutationID: UUID = UUID(),
        newWatchedCount: Int? = nil,
        command: SeriesMarkCommand
    ) async throws(LoadError) -> SeriesMe {
        latestMutationIDBySeries[id] = mutationID
        let prior = liveSeriesMe[id] ?? stored(.seriesMe(id, region: region))
        if var optimistic = prior {
            SeriesMutations.apply(command, to: &optimistic, newWatchedCount: newWatchedCount)
            liveSeriesMe[id] = optimistic
        }
        let optimisticEvent = SeriesMutation(id: mutationID, seriesID: id, command: command, stage: .optimistic)
        lastMutation = optimisticEvent
        homeViewer.handleMutation(optimisticEvent, model: self)

        do {
            let updated = try await markSeries(id, region: region, command: command)
            let committedEvent = SeriesMutation(id: mutationID, seriesID: id, command: command, stage: .committed(updated))
            lastMutation = committedEvent
            homeViewer.handleMutation(committedEvent, model: self)
            return updated
        } catch {
            if phase == .signedIn, latestMutationIDBySeries[id] == mutationID {
                if let prior {
                    liveSeriesMe[id] = prior
                } else {
                    liveSeriesMe.removeValue(forKey: id)
                }
            }
            let revertedEvent = SeriesMutation(id: mutationID, seriesID: id, command: command, stage: .reverted)
            lastMutation = revertedEvent
            homeViewer.handleMutation(revertedEvent, model: self)
            throw error
        }
    }

    /// Low-level POST for one series mark command (saves the response snapshot).
    public func markSeries(
        _ id: Int,
        region: String = Locale.current.region?.identifier ?? "US",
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
                liveSeriesMe[id] = decoded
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
}
