import Foundation

extension AppModel {
    /// Settings' Connected apps (`GET /api/app/me/connections`). A read
    /// after a write (`joining: false`) never joins one that may have left
    /// before the write landed.
    public func loadConnectedApps(joining: Bool = true) async throws(LoadError) -> ConnectedApps {
        try await load(ConnectedApps.connectedApps, joining: joining)
    }

    /// Hands the session read at Done to `service`
    /// (`POST /api/app/me/connections/:service/link`), by the member's own
    /// token: the extension's link, proved by one real read through the
    /// service before anything is stored. A refusal is a verdict with the
    /// server's words.
    public func linkConnection(_ service: String, cookies: [ConnectionCookie]) async throws(LoadError) -> ConnectionLinkReply {
        struct Payload: Encodable {
            let cookies: [ConnectionCookie]
        }
        let reply = try await sendProfileRequest(ConnectionLinkReply.self) {
            try await services.client.post("/api/app/me/connections/\(service)/link", json: Payload(cookies: cookies))
        }
        if reply.ok { connectionsChanged(service) }
        return reply
    }

    /// Disconnects `service` (`DELETE /api/app/me/connections/:service`):
    /// the stored session goes, what it marked stays. `removeFromServices`
    /// also takes it out of Your services; the answer says where it stood,
    /// for Undo (`keepConnectionService`).
    public func disconnectConnection(_ service: String, removeFromServices: Bool) async throws(LoadError) -> ConnectionDisconnected {
        let query: KeyValuePairs<String, String> = removeFromServices ? ["remove": "services"] : [:]
        let reply = try await sendProfileRequest(ConnectionDisconnected.self) {
            try await services.client.delete("/api/app/me/connections/\(service)", query: query)
        }
        connectionsChanged(service)
        if reply.removedAt != nil { servicesChanged() }
        return reply
    }

    /// Undo of "Also remove from Your services"
    /// (`POST /api/app/me/connections/:service/keep`): back where it stood.
    public func keepConnectionService(_ service: String, at: Int) async throws(LoadError) {
        struct Payload: Encodable { let at: Int }
        do {
            _ = try await services.client.post("/api/app/me/connections/\(service)/keep", json: Payload(at: at))
        } catch {
            await handle(error)
            throw .api(error)
        }
        connectionsChanged(service)
        servicesChanged()
    }

    /// An open card's detail
    public func loadConnectionDetail(_ service: String, joining: Bool = true) async throws(LoadError) -> ConnectionDetail {
        try await load(ConnectionDetail.screen(service), joining: joining)
    }

    /// Forget (`DELETE …/not-this-show?seriesId=&title=`): the next sync may
    /// match that title to the series again.
    public func forgetNotThisShow(_ service: String, seriesId: Int, title: String) async throws(LoadError) {
        do {
            _ = try await services.client.delete("/api/app/me/connections/\(service)/not-this-show", query: ["seriesId": String(seriesId), "title": title])
        } catch {
            await handle(error)
            throw .api(error)
        }
        services.screens.remove(ConnectionDetail.screen(service))
    }

    /// Sync now (`POST /api/app/me/connections/:service/sync`). `scope` is
    /// the first sync's How far back, sent only while the card asks it; a
    /// run already going is what was asked for. The page is read again,
    /// so the card shows the run.
    public func syncConnection(_ service: String, scope: SyncScopeChoice?) async throws(LoadError) {
        struct First: Encodable {
            let since: Double?

            func encode(to encoder: any Encoder) throws {
                var c = encoder.container(keyedBy: CodingKeys.self)
                // Everything is an explicit null, not a missing key
                try c.encode(since, forKey: .since)
            }

            private enum CodingKeys: String, CodingKey { case since }
        }
        struct Later: Encodable {}
        do {
            if let scope {
                _ = try await services.client.post("/api/app/me/connections/\(service)/sync", json: First(since: scope.since))
            } else {
                _ = try await services.client.post("/api/app/me/connections/\(service)/sync", json: Later())
            }
        } catch {
            await handle(error)
            throw .api(error)
        }
        connectionsChanged(service)
    }

    /// A run seen to end on Connected apps: what it marked watched moves
    /// Home's Continue watching and sync note, so Home reads them again.
    public func connectionRunEnded() {
        homeViewer.scheduleReloadAfterWrite(model: self)
    }

    /// A link or a disconnect: the kept page is stale, and Home's Get
    /// started and sync note read the links too.
    /// Your services changed on the server: the kept Streaming services
    /// page is stale
    private func servicesChanged() {
        services.screens.remove(Screen<SettingsServices>.settingsServices())
    }

    private func connectionsChanged(_ service: String) {
        services.screens.remove(ConnectedApps.connectedApps)
        services.screens.remove(ConnectionDetail.screen(service))
        homeViewer.scheduleReloadAfterWrite(model: self)
    }
}
