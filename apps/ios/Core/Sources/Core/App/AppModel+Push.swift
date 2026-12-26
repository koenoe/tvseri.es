import Foundation

/// This phone as the server knows it (`PUT /api/app/me/devices`)
struct PushPhone: Encodable, Equatable {
    let environment: PushService
    /// Messages keep the member's hours, not the server's
    let timeZone: String
    /// Apple's address for the app on this phone, in hex
    let token: String
}

/// Messages on this phone: iOS's permission, the phone's address, and what a
/// message's tap and buttons do.
extension AppModel {
    /// What iOS says now, at launch and on every return to the app: the
    /// member may have changed it in iOS's own Settings.
    func readPushPermission() async {
        guard let push = services.push else { return }
        await settle(await push.permission(), push)
    }

    /// iOS's one question, behind a button that says what the member would
    /// hear; whatever they answer, no button asks again
    public func askForNotifications() async {
        guard let push = services.push, pushPermission == .unasked else { return }
        await settle(await push.ask(), push)
    }

    private func settle(_ permission: PushPermission, _ push: any PushSystem) async {
        if pushPermission != permission { pushPermission = permission }
        switch permission {
        case .on:
            // At every launch, never from what was kept: Apple may have
            // given the phone another address
            if phase == .signedIn { await push.register() }
        case .denied:
            let leavePhone = await leavePhone()
            phone = nil
            await push.unregister()
            await leavePhone?()
        case .unasked:
            break
        }
    }

    /// The phone's address from Apple, for the server to keep with the
    /// member: again when it, the time zone or the member changed, and once
    /// a day, or the server takes the phone for one nobody opens the app on
    public func registerPhone(_ address: Data) async {
        guard phase == .signedIn, let push = services.push else { return }
        let next = PushPhone(
            environment: push.service,
            timeZone: TimeZone.autoupdatingCurrent.identifier,
            token: address.map { String(format: "%02x", $0) }.joined()
        )
        let now = services.now()
        if let phone, phone.known == next, now.timeIntervalSince(phone.at) < 24 * 60 * 60 { return }
        // Before the answer: a sign-out meanwhile takes it back too
        phone = (next, now)
        do {
            _ = try await services.client.put("/api/app/me/devices", json: next)
        } catch {
            if phone?.known == next { phone = nil }
            await handle(error)
        }
    }

    /// The server forgetting this phone: a sign-out sends it once the session
    /// has ended, so a slow server never holds one up. Should it not land,
    /// Apple refuses the address itself (`PushSystem.unregister`).
    func leavePhone() async -> (@Sendable () async -> Void)? {
        guard let phone else { return nil }
        return await services.client.lastWord("/api/app/me/devices/remove", json: ["token": phone.known.token])
    }

    // MARK: A message

    /// Its tap: the shell goes there once it's on screen and someone is
    /// signed in
    public func tapped(_ message: PushMessage) {
        guard phase == .signedIn else { return }
        tappedPlace = message.open
    }

    /// The shell has gone where the last tap asked
    public func openedTappedPlace() {
        tappedPlace = nil
    }

    /// "Favourite" on a finished series' message
    public func favourite(_ seriesID: Int) async {
        _ = await seriesStore.press(seriesID, MarkPlan(commands: [.setInList(list: .favorites, value: true)], quiet: true))
    }

    /// One row of Notifications, or "Stop messages like this"
    /// (`PUT /api/app/me/notifications/:kind`): the member's, on every phone
    public func setNotifications(_ kind: NotificationKind, on: Bool) async throws(LoadError) {
        struct Payload: Encodable { let on: Bool }
        try await write {
            try await services.client.put("/api/app/me/notifications/\(kind.rawValue)", json: Payload(on: on))
        }
    }
}
