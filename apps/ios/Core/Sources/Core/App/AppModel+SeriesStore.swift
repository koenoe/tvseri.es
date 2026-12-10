import Foundation

/// The store's server: the marking door and the reads an answer left owed.
extension AppModel: SeriesStoreBackend {
    public func send(_ input: SeriesMarkInput, series id: Int, region: String) async throws(SeriesWriteError) -> SeriesMarkResult {
        let response: APIResponse
        do {
            response = try await services.client.post(
                "/api/app/series/\(id)/marks",
                // The toast names a picked day in the viewer's own zone.
                query: ["region": region, "tz": TimeZone.current.identifier],
                json: input
            )
        } catch .savedUnread {
            throw .savedUnread
        } catch {
            await handle(error)
            throw .failed(.api(error))
        }
        guard phase == .signedIn else { throw .failed(.api(.transport(.cancelled))) }
        let reading = PerfSignposts.begin(PerfSignposts.markAnswer)
        // The store draws the answer as soon as this returns.
        defer { PerfSignposts.endAfterNextFrame(PerfSignposts.markAnswer, reading) }
        let answer = await Self.read(response.body, series: id, region: region, screens: services.screens, session: services.screens.session)
        // The session may have ended while the answer was read.
        guard phase == .signedIn else { throw .failed(.api(.transport(.cancelled))) }
        guard let answer else {
            // Saved, but this build can't read the answer: read the series again.
            throw .savedUnread
        }
        return answer
    }

    public func reloadMe(series id: Int, region: String) async -> SeriesMe? {
        try? await load(.seriesMe(id, region: region), joining: false)
    }

    public func reloadSeason(_ number: Int, series id: Int) async -> Season? {
        try? await load(.memberSeason(number, of: id), joining: false)
    }

    public func reloadHistory(series id: Int) async -> SeriesHistory? {
        try? await load(.seriesHistory(id), joining: false)
    }

    /// The answer, decoded off the main thread, and its series and seasons
    /// kept on the device under their own screens, so the next launch paints
    /// them; the answer itself is no screen. Nil when this build can't read
    /// it. The body is parsed twice: `SeriesMe` and `Season` aren't
    /// `Encodable`, and a season the typed answer drops is still kept.
    @concurrent
    private nonisolated static func read(_ body: Data, series id: Int, region: String, screens: ScreenLoader, session: UInt64) async -> SeriesMarkResult? {
        guard let answer = try? JSONDecoder().decode(SeriesMarkResult.self, from: body) else { return nil }
        guard let object = try? JSONSerialization.jsonObject(with: body) as? [String: Any] else { return answer }
        if let series = object["series"], let body = try? JSONSerialization.data(withJSONObject: series) {
            screens.save(APIResponse(status: 200, body: body, etag: nil), for: .seriesMe(id, region: region), session: session)
        }
        for case let season as [String: Any] in object["seasons"] as? [Any] ?? [] {
            guard let number = season["number"] as? Int, let body = try? JSONSerialization.data(withJSONObject: season) else { continue }
            screens.save(APIResponse(status: 200, body: body, etag: nil), for: .memberSeason(number, of: id), session: session)
        }
        return answer
    }
}
