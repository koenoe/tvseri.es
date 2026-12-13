import Foundation

extension AppModel {
    /// How long the app waits for a link: the API's test read has 11
    /// seconds, its function 15, and the web's route gives up at 14. Past
    /// those its refusal still arrives (the app's own requests give up at 15).
    private static let linkTimeout: TimeInterval = 25

    /// Settings' Connected apps (`GET /api/app/me/connections`). A reload
    /// after a write (`joining: false`) never joins a read that may have left
    /// before the write landed.
    public func loadConnectedApps(joining: Bool = true) async throws(LoadError) -> ConnectedApps {
        try await load(.connectedApps, joining: joining)
    }

    /// Mints a code that lets this device link `service`
    /// (`POST /api/app/me/connections/link-code`): one live code per member,
    /// good for five minutes. `sync` asks for a manual-sync service's Sync
    /// now, the same hand-over with its How far back, which the link then
    /// runs. Refused with `.syncRunning` (409) or `.syncTooSoon` (429).
    public func connectionLinkCode(
        _ service: String,
        sync scope: ConnectionScope? = nil
    ) async throws(LoadError) -> ConnectionLinkCode {
        struct Payload: Encodable {
            let service: String
            /// A manual-sync service's Sync now: the link it makes runs the
            /// sync, with its How far back. Left out for a link.
            let sync: SinceBody?
        }
        return try await sendProfileRequest(ConnectionLinkCode.self) {
            try await services.client.post(
                "/api/app/me/connections/link-code",
                json: Payload(service: service, sync: scope.map { SinceBody(since: $0.sinceDay?.epochMs) })
            )
        }
    }

    /// Sync now's body (`ConnectionSyncRequestSchema`): `since` is the chosen
    /// day's start (epoch ms) for a connection's first sync, nil for the
    /// whole history.
    private struct SinceBody: Encodable {
        let since: Int?
    }

    /// Forgets a code the member backed out of, so nothing links to it later.
    /// Best effort: the code runs out on its own in minutes.
    public func cancelConnectionLinkCode(_ code: String) async {
        _ = try? await services.client.delete("/api/app/me/connections/link-code", json: ["code": code])
    }

    /// Hands the session the web view collected to `service` with its code
    /// (`POST /api/app/me/connections/:service/link`): the same link the
    /// extension makes, proved by one real read through the service before
    /// anything is stored. Its refusal is a verdict with the server's words.
    public func linkConnection(
        _ service: String,
        code: String,
        cookies: [ConnectionCookie],
        storage: ConnectionStorage?,
        userAgent: String?
    ) async throws(LoadError) -> ConnectionLinkReply {
        struct Payload: Encodable {
            let code: String
            let cookies: [ConnectionCookie]
            let storage: ConnectionStorage?
            let userAgent: String?
        }
        let reply = try await sendProfileRequest(ConnectionLinkReply.self) {
            try await services.client.post(
                "/api/app/me/connections/\(service)/link",
                json: Payload(code: code, cookies: cookies, storage: storage, userAgent: userAgent),
                timeout: Self.linkTimeout
            )
        }
        // The card, Home's Get started and its sync note read the link
        services.screens.remove(Screen<ConnectedApps>.connectedApps)
        homeViewer.scheduleReloadAfterWrite(model: self)
        return reply
    }

    /// Starts a sync now (`POST …/sync`): `since` counts for a first sync
    /// only, the chosen day's start; nil reads everything. A sync already
    /// going (409) is what was asked for.
    public func syncConnection(_ service: String, since: Date? = nil) async throws(LoadError) -> ConnectionSyncReply {
        do {
            return try await sendProfileRequest(ConnectionSyncReply.self) {
                try await services.client.post(
                    "/api/app/me/connections/\(service)/sync",
                    json: SinceBody(since: since?.epochMs)
                )
            }
        } catch LoadError.api(.syncRunning) {
            return ConnectionSyncReply(state: .running)
        }
    }

    /// Disconnects `service`: the stored session goes, what it marked stays.
    /// `removingFromServices` takes it out of Your services too (the answer
    /// says where it left the list, for Undo).
    public func disconnectConnection(
        _ service: String,
        removingFromServices: Bool
    ) async throws(LoadError) -> ConnectionDisconnected {
        let path = "/api/app/me/connections/\(service)"
        let reply: ConnectionDisconnected
        if removingFromServices {
            reply = try await sendProfileRequest(ConnectionDisconnected.self) {
                try await services.client.delete(path, query: ["remove": "services"])
            }
            // The list changed: the services page reads again where it shows
            services.screens.remove(.settingsServices())
            profileStore.notifyLibraryChanged()
        } else {
            // No body to read: the service stayed in the list
            _ = try await sendProfileWrite { try await services.client.delete(path) }
            reply = .kept
        }
        services.screens.remove(Screen<ConnectedApps>.connectedApps)
        homeViewer.scheduleReloadAfterWrite(model: self)
        return reply
    }

    /// Undo of "Also remove … from Your services" (`POST …/keep`): the
    /// service back at `place`, the place it left. The answer is the list
    /// the server kept, as a services save's is.
    public func keepConnectionInServices(
        _ service: String,
        at place: Int,
        region: String = Locale.appRegion
    ) async throws(LoadError) -> ProfileWatchProvidersResult {
        struct Payload: Encodable {
            let at: Int
        }
        let kept = try await sendProfileRequest(ProfileWatchProvidersResult.self) {
            try await services.client.post("/api/app/me/connections/\(service)/keep", json: Payload(at: place))
        }
        recordSavedServices(kept, region: Locale.regionCode(region))
        profileStore.recordWatchesOn(kept)
        profileStore.notifyLibraryChanged()
        return kept
    }
}
