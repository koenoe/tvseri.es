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
        guard let answer = try? JSONDecoder().decode(SeriesMarkResult.self, from: response.body) else {
            // Saved, but this build can't read the answer: read the series again.
            throw .savedUnread
        }
        keep(answer, of: response, series: id, region: region)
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

    /// The answer's series and seasons kept on the device under their own
    /// screens, so the next launch paints them; the answer itself is no screen.
    private func keep(_ answer: SeriesMarkResult, of response: APIResponse, series id: Int, region: String) {
        guard let object = try? JSONSerialization.jsonObject(with: response.body) as? [String: Any] else { return }
        if let series = object["series"], let body = try? JSONSerialization.data(withJSONObject: series) {
            services.screens.save(APIResponse(status: 200, body: body, etag: nil), for: .seriesMe(id, region: region))
        }
        for case let season as [String: Any] in object["seasons"] as? [Any] ?? [] {
            guard let number = season["number"] as? Int, let body = try? JSONSerialization.data(withJSONObject: season) else { continue }
            services.screens.save(APIResponse(status: 200, body: body, etag: nil), for: .memberSeason(number, of: id))
        }
    }
}
