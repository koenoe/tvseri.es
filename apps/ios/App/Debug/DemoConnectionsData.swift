#if DEMO
/// Connected apps' demo answers: nothing connected yet, a link that works,
/// Sync now queued, a card with no detail, the review's writes, a Disconnect,
/// Plex's writes and the welcome's connect step.
nonisolated enum DemoConnectionsData {
    /// `GET /api/app/me/connections`
    static let page = DemoContract.answer("connections/none")

    /// `POST /api/app/me/connections/:service/link`
    static let linked = DemoContract.answer("connections-link/linked")

    /// `POST /api/app/me/connections/:service/sync`
    static let queued = DemoContract.answer("connections-sync/queued")

    /// `GET /api/app/me/connections/:service`
    static let detail = DemoContract.answer("connection-detail/signed-out")

    /// `POST …/review/resolve`
    static let resolved = DemoContract.answer("connection-review-resolve/partial")

    /// `POST …/review/dismiss`
    static let dismissed = DemoContract.answer("connection-review-dismiss/skipped")

    /// `POST …/review/dismiss-all`
    static let dismissedAll = DemoContract.answer("connection-review-dismiss-all/skipped")

    /// `GET …/review?cursor=`
    static let reviewPage = DemoContract.answer("connection-review/empty")

    /// `DELETE /api/app/me/connections/:service`
    static let disconnected = DemoContract.answer("connections-disconnect/disconnected")

    /// `GET /api/app/me/plex`
    static let plexDetail = DemoContract.answer("plex/no-activity")

    /// `POST`, `PATCH` and `DELETE /api/app/me/plex`
    static let plexWritten = DemoContract.answer("plex-write/created")

    /// `POST /api/app/me/plex/url` (a made-up token)
    static let plexURL = DemoContract.answer("plex-url/url")

    /// `GET /api/app/welcome/history`
    static let welcomeHistory = DemoContract.answer("welcome-history/nothing-linked")
}
#endif
