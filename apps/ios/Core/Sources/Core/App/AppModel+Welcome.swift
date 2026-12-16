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

    /// Explicitly finishes onboarding without connecting apps so Finish
    /// setting up stays hidden on Home and Profile overview.
    @discardableResult
    public func dismissWelcome() async -> Bool {
        guard phase == .signedIn else { return false }
        let stamped = try? await sendProfileRequest(WelcomeStamped.self) {
            try await services.client.put("/api/app/me/welcome", json: ["dismissed": true])
        }
        guard stamped != nil else { return false }
        homeViewer.clearSetup()
        services.screens.remove(.homeMe(region: Locale.appRegion))
        services.screens.remove(.welcome)
        profileStore.notifyLibraryChanged()
        return true
    }

    private func stampWelcome(_ body: [String: Bool]) async {
        guard phase == .signedIn else { return }
        _ = try? await sendProfileRequest(WelcomeStamped.self) {
            try await services.client.put("/api/app/me/welcome", json: body)
        }
    }
}
