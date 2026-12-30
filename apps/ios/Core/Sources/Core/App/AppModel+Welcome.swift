import Foundation

extension AppModel {
    /// The welcome opens by itself once: straight after the sign-in that
    /// made the account, while no client has shown it (`Me.welcomeSeen`),
    /// so one seen on the web never opens again here.
    public var welcomeDue: Bool {
        phase == .signedIn && welcomePending && me?.welcomeSeen == false
    }

    /// The region the welcome's series are read in: the member's, else the
    /// device's.
    public var welcomeRegion: String {
        me?.region ?? Locale.appRegion
    }

    /// The welcome has opened (by itself or from Finish setting up): the
    /// first time it is stamped seen on the server (`PUT
    /// /api/app/me/welcome`), so it never opens by itself again. A stamp
    /// that doesn't land changes nothing here: only a new account's sign-in
    /// opens it.
    public func welcomeOpened() async {
        welcomePending = false
        guard var member = me, !member.welcomeSeen else { return }
        member.welcomeSeen = true
        keep(member)
        await stampWelcome(["seen": true])
    }

    /// The member kept the username the welcome offered: Finish setting
    /// up counts the username as done (a changed one is stamped by its save).
    public func keepUsername() async {
        await stampWelcome(["usernameChosen": true])
    }

    /// Finish setting up closed for good, or (Undo) opened again, as
    /// `setupClosed` already shows it on every screen: back as it was when
    /// the write is refused. A quick Undo is sent once the close has landed,
    /// never ahead of it, and the kept answers go: a launch before the next
    /// read would open on the card as it was
    @discardableResult
    public func stampSetupClosed(_ closed: Bool) async -> Bool {
        let member = me?.id
        let before = setupStamp
        let stamp = Task {
            // A close that never saved leaves nothing to undo
            if await before?.value == false, !closed { return true }
            return await stampWelcome(["dismissed": closed])
        }
        setupStamp = stamp
        let stamped = await stamp.value
        // Signed out meanwhile: the next account's card is its own.
        guard phase == .signedIn, me?.id == member else { return false }
        guard stamped else {
            if setupClosed == closed { setupClosed = !closed }
            return false
        }
        services.screens.remove(.homeMe(region: Locale.appRegion))
        if let me { services.screens.remove(.profileOverview(username: me.username)) }
        homeViewer.setupStamped(closed: closed)
        return true
    }

    /// Home's "first sync done" closed for good, as `closedStrip` already
    /// shows it: back when the write is refused. One that finishes later
    /// shows again.
    public func closeFirstSync(_ strip: HomeMe.SyncStrip) async -> Bool {
        let member = me?.id
        let stamped = await stampWelcome(["firstSyncClosed": true])
        // Signed out meanwhile: the next account's strip is its own.
        guard phase == .signedIn, me?.id == member else { return true }
        guard stamped else {
            if homeViewer.closedStrip == strip { homeViewer.closedStrip = nil }
            return false
        }
        services.screens.remove(.homeMe(region: Locale.appRegion))
        homeViewer.stripStamped()
        return true
    }

    @discardableResult
    private func stampWelcome(_ body: [String: Bool]) async -> Bool {
        guard phase == .signedIn else { return false }
        do {
            // It answers the stamps as sent: nothing to take from it.
            struct Stamped: Decodable {}
            _ = try await sendProfileRequest(Stamped.self) {
                try await services.client.put("/api/app/me/welcome", json: body)
            }
            return true
        } catch {
            return false
        }
    }
}
