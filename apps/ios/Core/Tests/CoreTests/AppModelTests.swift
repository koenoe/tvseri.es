import Core
import Foundation
import Testing

/// The app's phases and the member's session actions.
@MainActor
struct AppModelTests {
    // MARK: Launch and update

    @Test func launchesToTheWelcomeScreenWithNothingStored() {
        let h = Harness()

        #expect(h.model().phase == .signedOut)
    }

    @Test func launchesSignedInWithAStoredPairAndPaintsTheLastMemberFirst() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        await h.model().refresh()

        let next = h.model() // the next launch, before any request

        #expect(next.phase == .signedIn)
        #expect(next.me?.username == "alex")
        #expect(next.ownerProfile.username == "alex")
    }

    // MARK: A Keychain that can't be read at launch

    /// A member signed in, their `/me` kept, and a revoke still to send.
    private func signedInEarlier(_ h: Harness) async throws {
        try await h.signIn()
        try await h.answerMe()
        await h.model().refresh()
        try h.store.writeRevocations(["earlier-refresh"])
    }

    @Test func anUnreadableKeychainAtLaunchShowsSignedOutAndKeepsEverything() async throws {
        let h = Harness()
        try await signedInEarlier(h)
        h.store.isLocked = true

        let model = h.model()

        #expect(model.phase == .signedOut)
        #expect(model.me == nil)
        #expect(model.ownerProfile.isUnnamed)
        h.store.isLocked = false
        #expect(try h.store.read() != nil)
        #expect(try h.store.revocations() == ["earlier-refresh"])
        #expect(model.stored(.me)?.username == "alex")
    }

    @Test func anUnreadableLaunchSignsInOnceTheKeychainReads() async throws {
        let h = Harness()
        try await signedInEarlier(h)
        h.store.isLocked = true
        let model = h.model()

        await model.refresh() // still locked: no verdict yet
        #expect(model.phase == .signedOut)
        h.store.isLocked = false

        await model.refresh()

        #expect(model.phase == .signedIn)
        #expect(model.me?.username == "alex")
        #expect(model.ownerProfile.username == "alex")
    }

    @Test func anUnreadableLaunchWithNothingStoredStaysSignedOut() async throws {
        let h = Harness()
        h.store.isLocked = true
        let model = h.model()

        h.store.isLocked = false
        await model.refresh()

        #expect(model.phase == .signedOut)
        #expect(model.me == nil)
    }

    @Test func a426ShowsTheUpdateScreen() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (426, ["Content-Type": "application/json"], Data(#"{"error":"UpgradeRequired"}"#.utf8)) }
        let model = h.model()

        await model.refresh()

        #expect(model.phase == .updateRequired)
        #expect(try h.store.read() != nil) // updating keeps the member signed in
    }

    @Test func aSessionEndingUnderTheUpdateScreenKeepsTheUpdateScreen() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (426, [:], Data()) }
        let model = h.model()
        await model.refresh()

        await model.endSession()

        #expect(model.phase == .updateRequired)
    }

    // MARK: Sign in

    /// The browser: the auth server's pages, with the member typing their code.
    private func browser(_ h: Harness) -> (URL) async throws -> URL? {
        { url in try await h.server.authorize(url) }
    }

    @Test func signingInExchangesTheCodeWithItsVerifierAndStoresThePairFirst() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()

        await model.signIn(through: browser(h))

        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
        #expect(model.me?.username == "alex")
        let stored = try #require(try h.store.read())
        #expect(await h.server.apiCalls == [stored.accessToken])
        #expect(stored.expiresAt == h.clock.now + 86_400)
        #expect(h.background.events.first == "begin Finish signing in")
    }

    /// The welcome opens by itself once: after the sign-in that made the
    /// account, while no client has shown it. Opening it stamps it seen on
    /// the server, so it never opens by itself again, here or on the web.
    @Test func onlyTheSignInThatMadeTheAccountOpensTheWelcome() async throws {
        let h = Harness()
        var member = try JSONSerialization.jsonObject(with: Contract.data("app/me/member.json")) as! [String: Any]
        member["createdAt"] = "2026-12-04T12:00:05.000Z" // 5 s after the test clock's now
        let fresh = try JSONSerialization.data(withJSONObject: member)
        let stamped = try Contract.data("app/welcome-stamped/seen.json")
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/welcome" ? (200, [:], stamped) : (200, [:], fresh)
        }
        let model = h.model()

        await model.signIn(through: browser(h))

        #expect(model.phase == .signedIn)
        #expect(model.welcomeDue)

        await model.welcomeOpened()

        #expect(!model.welcomeDue)
        #expect(model.me?.welcomeSeen == true)
        let stamp = try #require(await h.server.requests.first { $0.httpMethod == "PUT" })
        #expect(stamp.url?.path() == "/api/app/me/welcome")
        #expect(try JSONDecoder().decode([String: Bool].self, from: stamp.httpBody ?? Data()) == ["seen": true])

        let returning = Harness()
        try await returning.answerMe()
        let back = returning.model()
        await back.signIn(through: browser(returning))
        #expect(back.phase == .signedIn)
        #expect(!back.welcomeDue)
    }

    /// A new account that saw the welcome on the web first never gets it
    /// again in the app.
    @Test func aWelcomeSeenOnTheWebDoesntOpenAgain() async throws {
        let h = Harness()
        var member = try JSONSerialization.jsonObject(with: Contract.data("app/me/member.json")) as! [String: Any]
        member["createdAt"] = "2026-12-04T12:00:05.000Z"
        member["welcomeSeen"] = true
        let fresh = try JSONSerialization.data(withJSONObject: member)
        await h.server.answerAPI { _ in (200, [:], fresh) }
        let model = h.model()

        await model.signIn(through: browser(h))

        #expect(model.phase == .signedIn)
        #expect(!model.welcomeDue)
    }

    /// Keeping the generated username stamps it chosen, so the row's
    /// username part is done.
    @Test func keepingTheUsernameStampsItChosen() async throws {
        let h = Harness()
        try await h.signIn()
        let stamped = try Contract.data("app/welcome-stamped/seen.json")
        let me = try Contract.data("app/me/member.json")
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/welcome" ? (200, [:], stamped) : (200, [:], me)
        }
        let model = h.model()
        await model.refresh()

        await model.keepUsername()

        let stamp = try #require(await h.server.requests.first { $0.httpMethod == "PUT" })
        #expect(stamp.url?.path() == "/api/app/me/welcome")
        #expect(try JSONDecoder().decode([String: Bool].self, from: stamp.httpBody ?? Data()) == ["usernameChosen": true])
    }

    /// Undo straight after Close reaches the server after it, and leaves the
    /// card open
    @Test func aQuickUndoFollowsTheClose() async throws {
        let h = Harness()
        try await h.signIn()
        let stamped = try Contract.data("app/welcome-stamped/seen.json")
        let me = try Contract.data("app/me/member.json")
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/welcome" ? (200, [:], stamped) : (200, [:], me)
        }
        let model = h.model()
        await model.refresh()

        model.setupClosed = true
        let close = Task { await model.stampSetupClosed(true) }
        await Task.yield()
        model.setupClosed = false
        _ = await model.stampSetupClosed(false)
        _ = await close.value

        let stamps = try await h.server.requests.filter { $0.httpMethod == "PUT" }
            .map { try JSONDecoder().decode([String: Bool].self, from: $0.httpBody ?? Data()) }
        #expect(stamps == [["dismissed": true], ["dismissed": false]])
        #expect(!model.setupClosed)
    }

    @Test func theSignInOpensTheAuthServerForTheAppsClientAndHttpsCallback() async throws {
        let h = Harness()
        let model = h.model()
        var opened: URL?

        await model.signIn { url in
            opened = url
            return nil
        }

        let url = try #require(opened)
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let query = Dictionary(uniqueKeysWithValues: items.map { ($0.name, $0.value ?? "") })
        #expect(url.host() == FakeServer.authHost)
        #expect(url.path() == "/authorize")
        #expect(query["client_id"] == "ios")
        #expect(query["redirect_uri"] == "https://\(FakeServer.apiHost)/sign-in/ios")
        #expect(query["response_type"] == "code")
        #expect(query["code_challenge_method"] == "S256")
        #expect(query["code_challenge"]?.count == 43)
        #expect((query["state"]?.count ?? 0) >= 22)
        #expect(query["provider"] == nil) // the start page: every way in
    }

    /// A way picked in the app skips the start page: OpenAuth's `provider`
    /// goes straight to it, whatever id the config names.
    @Test(arguments: ["google", "code", "microsoft"])
    func aChosenWayInOpensItsProviderDirectly(_ provider: String) async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        var opened: URL?

        await model.signIn(via: provider) { url in
            opened = url
            return try await h.server.authorize(url)
        }

        let url = try #require(opened)
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        #expect(items.first { $0.name == "provider" }?.value == provider)
        #expect(items.first { $0.name == "client_id" }?.value == "ios")
        #expect(model.phase == .signedIn)
    }

    @Test func aFailedSignInsMessageCanBeDismissed() async {
        let h = Harness()
        let model = h.model()
        await model.signIn { _ in throw URLError(.notConnectedToInternet) }

        model.dismissSignInError()

        #expect(model.signInError == nil)
    }

    @Test func cancellingTheSignInIsNoError() async {
        let h = Harness()
        let model = h.model()

        await model.signIn { _ in nil }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == nil)
        #expect(!model.isSigningIn)
    }

    @Test func aCallbackForAnotherSignInIsNeverExchanged() async throws {
        let h = Harness()
        let model = h.model()

        await model.signIn { url in
            var callback = URLComponents(url: try await h.server.authorize(url), resolvingAgainstBaseURL: false)
            let items = callback?.queryItems ?? []
            callback?.queryItems = items.map { $0.name == "state" ? URLQueryItem(name: "state", value: "another") : $0 }
            return callback?.url
        }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 0)
    }

    /// Cancelling at Apple inside the sheet (the start page's Continue with
    /// Apple) comes back as Apple's own error: the member closed it, as a
    /// closed sheet, so no message.
    @Test func cancellingAtAppleInTheSheetIsNoError() async {
        let h = Harness()
        let model = h.model()

        // OpenAuth's error redirect carries no state.
        await model.signIn { _ in URL(string: "https://\(FakeServer.apiHost)/sign-in/ios?error=user_cancelled_authorize") }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == nil)
        #expect(await h.server.tokenCalls == 0)
    }

    /// Apple's sign-in that couldn't finish (`access_denied`) is a refusal.
    @Test func anAppleSignInThatCouldNotFinishIsRefused() async {
        let h = Harness()
        let model = h.model()

        await model.signIn { _ in
            URL(string: "https://\(FakeServer.apiHost)/sign-in/ios?error=access_denied&error_description=Sign%20in%20with%20Apple%20could%20not%20finish")
        }

        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func anErrorCallbackIsARefusedSignIn() async {
        let h = Harness()
        let model = h.model()

        await model.signIn { _ in URL(string: "https://\(FakeServer.apiHost)/sign-in/ios?error=access_denied&state=x") }

        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func aCodeTheAuthServerRefusesIsARefusedSignIn() async throws {
        let h = Harness()
        let model = h.model()

        await model.signIn { url in
            let callback = try await h.server.authorize(url)
            return URL(string: callback.absoluteString.replacing("code-", with: "code-9"))
        }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 1)
        #expect(try h.store.read() == nil)
    }

    @Test func anAuthServerOutageDuringTheExchangeCanBeTriedAgain() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        await h.server.answerToken(with: .timeout)

        await model.signIn(through: browser(h))
        #expect(model.signInError == .unavailable)
        #expect(model.phase == .signedOut)

        await h.server.answerToken(with: .issue)
        await model.signIn(through: browser(h))
        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
    }

    @Test func aBrowserThatFailsIsAnUnavailableSignIn() async {
        let h = Harness()
        let model = h.model()

        await model.signIn { _ in throw URLError(.notConnectedToInternet) }

        #expect(model.signInError == .unavailable)
    }

    // MARK: Sign out

    @Test func signingOutEndsTheSessionThenRevokesItsRefreshToken() async throws {
        let h = Harness()
        let tokens = try await h.signIn()
        let model = h.model()

        await model.signOut()

        #expect(model.phase == .signedOut)
        #expect(try h.store.read() == nil)
        #expect(await h.server.revoked == [tokens.refreshToken])
    }

    @Test func aFailedRevokeStillSignsOut() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.failRevoke()
        let model = h.model()

        await model.signOut()

        #expect(model.phase == .signedOut)
        #expect(try h.store.read() == nil)
    }

    /// Security review 10 Dec: a revoke that didn't land was never sent
    /// again, so a sign-out offline left the refresh token live on the
    /// server. It's kept and sent at each launch until the server takes it,
    /// then never again; a later sign-in doesn't drop it.
    @Test func aFailedRevokeIsSentAgainAtEachLaunchUntilItLands() async throws {
        let h = Harness()
        let first = try await h.signIn().refreshToken
        await h.server.failRevoke()
        await h.model().signOut()
        #expect(await h.server.revoked == [first])

        let next = try await h.signIn().refreshToken
        await h.model().refresh()
        #expect(await h.server.revoked == [first, first], "a launch still failing sends it again")

        await h.server.failRevoke(false)
        await h.model().signOut()
        #expect(Set(await h.server.revoked.dropFirst(2)) == [first, next])
        let landed = await h.server.revoked.count
        await h.model().refresh()
        #expect(await h.server.revoked.count == landed, "a landed revoke is never sent again")
    }

    // MARK: Account deletion

    @Test func deletingTheAccountSendsTheUsernameThenEndsAndRevokesTheSession() async throws {
        let h = Harness()
        let tokens = try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        await h.server.answerAPI { _ in (202, [:], Data()) }

        let outcome = await model.deleteAccount(confirm: " alex ")

        #expect(outcome == .deleted)
        let request = try #require(await h.server.requests.first { $0.httpMethod == "DELETE" })
        #expect(request.url?.path() == "/api/app/me")
        #expect(try JSONDecoder().decode([String: String].self, from: request.httpBody ?? Data()) == ["confirm": "alex"])
        #expect(model.phase == .signedOut)
        #expect(model.notice == .accountDeleted)
        #expect(try h.store.read() == nil)
        #expect(await h.server.revoked == [tokens.refreshToken])
    }

    @Test func theDeletionNoticeCanBeDismissed() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (202, [:], Data()) }
        let model = h.model()
        _ = await model.deleteAccount(confirm: "alex")

        model.dismissNotice()

        #expect(model.notice == nil)
        #expect(model.phase == .signedOut)
    }

    @Test func anotherUsernameRemovesNothing() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()

        let outcome = await model.deleteAccount(confirm: "koen")

        #expect(outcome == .mismatch)
        #expect(await h.server.requests.allSatisfy { $0.httpMethod != "DELETE" })
        #expect(model.phase == .signedIn)
    }

    @Test func theServersMismatchIsAMismatch() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (400, [:], Data()) }
        let model = h.model() // no member loaded: the server decides

        #expect(await model.deleteAccount(confirm: "alex") == .mismatch)
        #expect(model.phase == .signedIn)
    }

    @Test func aFailedDeletionKeepsTheSession() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (502, [:], Data(#"{"error":"Failed"}"#.utf8)) }
        let model = h.model()

        #expect(await model.deleteAccount(confirm: "alex") == .failed)
        #expect(model.phase == .signedIn)
        #expect(try h.store.read() != nil)
        #expect(await h.server.revoked.isEmpty)
    }
}
