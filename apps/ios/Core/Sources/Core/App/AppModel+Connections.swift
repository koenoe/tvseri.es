import Foundation

extension AppModel {
    /// Settings' Connected apps (`GET /api/app/me/connections`). A read
    /// after a write (`joining: false`) never joins one that may have left
    /// before the write landed.
    public func loadConnectedApps(joining: Bool = true) async throws(LoadError) -> ConnectedApps {
        try await load(ConnectedApps.connectedApps, joining: joining)
    }

    /// Mints a code that lets this device link `service`
    /// (`POST /api/app/me/connections/link-code`): one live code per
    /// member, good for five minutes, with the sign-in's page and words.
    public func connectionLinkCode(_ service: String) async throws(LoadError) -> ConnectionLinkCode {
        try await sendProfileRequest(ConnectionLinkCode.self) {
            try await services.client.post("/api/app/me/connections/link-code", json: ["service": service])
        }
    }

    /// Stops a code the member backed out of, so nothing links to it later.
    /// A failure leaves it to run out on its own in minutes.
    public func cancelConnectionLinkCode(_ code: String) async {
        _ = try? await services.client.delete("/api/app/me/connections/link-code", json: ["code": code])
    }

    /// Hands the session read at Done to `service` with its code
    /// (`POST /api/app/me/connections/:service/link`): the extension's
    /// link, proved by one real read through the service before anything is
    /// stored. A refusal is a verdict with the server's words.
    public func linkConnection(_ service: String, code: String, cookies: [ConnectionCookie]) async throws(LoadError) -> ConnectionLinkReply {
        struct Payload: Encodable {
            let code: String
            let cookies: [ConnectionCookie]
        }
        let reply = try await sendProfileRequest(ConnectionLinkReply.self) {
            try await services.client.post("/api/app/me/connections/\(service)/link", json: Payload(code: code, cookies: cookies))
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

    /// A link or a disconnect: the kept page is stale, and Home's Get
    /// started and sync note read the links too.
    private func connectionsChanged() {
        services.screens.remove(ConnectedApps.connectedApps)
        homeViewer.scheduleReloadAfterWrite(model: self)
    }
}
