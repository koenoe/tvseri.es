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
        if reply.ok { connectionsChanged() }
        return reply
    }

    /// Disconnects `service` (`DELETE /api/app/me/connections/:service`):
    /// the stored session goes, what it marked stays.
    public func disconnectConnection(_ service: String) async throws(LoadError) {
        do {
            _ = try await services.client.delete("/api/app/me/connections/\(service)")
        } catch {
            await handle(error)
            throw .api(error)
        }
        connectionsChanged()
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
        connectionsChanged()
    }

    /// A run seen to end on Connected apps: what it marked watched moves
    /// Home's Continue watching and sync note, so Home reads them again.
    public func connectionRunEnded() {
        homeViewer.scheduleReloadAfterWrite(model: self)
    }

    /// A link or a disconnect: the kept page is stale, and Home's Get
    /// started and sync note read the links too.
    private func connectionsChanged() {
        services.screens.remove(ConnectedApps.connectedApps)
        homeViewer.scheduleReloadAfterWrite(model: self)
    }
}
