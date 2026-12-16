import Core
import Foundation
import Testing

/// Settings' Connected apps and its in-app Connect: the server's answers as
/// the contract holds them, and the sign-in's order of things, above all
/// that a session leaves the device only when the member presses Done.
@MainActor
struct ConnectedAppsTests {
    private static let decoder = JSONDecoder()

    nonisolated private static let linkCode = String(decoding: (try? Contract.data("app/connections-link-code/netflix.json")) ?? Data(), as: UTF8.self)
    nonisolated private static let linked = String(decoding: (try? Contract.data("app/connections-link/linked.json")) ?? Data(), as: UTF8.self)
    nonisolated private static let signedOut = String(decoding: (try? Contract.data("app/connections-link/signed-out.json")) ?? Data(), as: UTF8.self)

    private static let session = ConnectionCookie(domain: ".netflix.com", expiresDate: nil, httpOnly: true, name: "NetflixId", path: "/", sameSite: nil, secure: true, value: "v=2")
    private static let elsewhere = ConnectionCookie(domain: ".amazon.com", expiresDate: nil, httpOnly: true, name: "session-id", path: "/", sameSite: nil, secure: true, value: "x")
    private static let profileGate = ConnectionCookie(domain: "www.netflix.com", expiresDate: nil, httpOnly: false, name: "nfvdid", path: "/", sameSite: nil, secure: true, value: "y")

    private func signedIn() async throws -> (Harness, AppModel) {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        return (h, model)
    }

    /// The API as the sign-in meets it: a code, then the link's `answer`.
    private func answer(_ h: Harness, link answer: String = linked, linkStatus: Int = 200) async {
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/me/connections/link-code": (200, [:], Data(Self.linkCode.utf8))
            case "/api/app/me/connections/netflix/link": (linkStatus, [:], Data(answer.utf8))
            default: (204, [:], Data())
            }
        }
    }

    private func links(_ h: Harness) async -> [URLRequest] {
        await h.server.requests.filter { $0.url?.path() == "/api/app/me/connections/netflix/link" }
    }

    // MARK: Contract

    @Test func everyPageAnswerDecodes() throws {
        let files = try Contract.files("app", "connections")
        #expect(files.map(\.lastPathComponent) == ["linked.json", "none.json", "signed-out.json"])
        for file in files {
            #expect(throws: Never.self, "\(file.lastPathComponent)") {
                try Self.decoder.decode(ConnectedApps.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test func aLiveLinkReadsWithItsProfileAndItsLastSyncOnTheDevicesClock() throws {
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/linked.json"))
        let card = try #require(page.cards.first)

        #expect(page.summary == "Netflix connected")
        #expect(card.id == "netflix")
        #expect(card.state == .on)
        #expect(card.isLinked)
        #expect(card.pill?.tone == .connected)
        #expect(card.pill?.word == "Connected")
        #expect(card.profile?.name == "Robin")
        let at = try #require(card.status.at)
        let london = try #require(TimeZone(identifier: "Europe/London"))
        #expect(card.statusLine(now: Date(timeIntervalSince1970: at / 1000 + 3600), timeZone: london) == "Syncing · Robin · last sync today at 21:14")
    }

    @Test func aServiceThatSignedTheSessionOutOpensFirstAndAsksToConnectAgain() throws {
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/signed-out.json"))
        let card = try #require(page.cards.first)

        #expect(page.opens == "netflix")
        #expect(card.state == .signedOut)
        #expect(card.connect == "Connect again")
        #expect(card.reconnect != nil)
    }

    @Test func theLinkCodeCarriesTheSignInsDesktopBrowserAndWords() throws {
        let code = try Self.decoder.decode(ConnectionLinkCode.self, from: Data(Self.linkCode.utf8))

        #expect(code.signIn.url == URL(string: "https://www.netflix.com/"))
        #expect(code.signIn.cookieDomain == "netflix.com")
        #expect(code.signIn.sessionCookie == "NetflixId")
        #expect(code.signIn.userAgent.contains("Macintosh"))
        #expect(code.signIn.words.done == "Done")
    }

    // MARK: The session

    @Test func onlyTheServicesOwnCookiesLeaveAndOnlyOnceItsSessionIsThere() {
        let jar = [Self.session, Self.elsewhere, Self.profileGate]

        #expect(ConnectionCookie.session(of: jar, domain: "netflix.com", sessionCookie: "NetflixId") == [Self.session, Self.profileGate])
        #expect(ConnectionCookie.session(of: [Self.elsewhere, Self.profileGate], domain: "netflix.com", sessionCookie: "NetflixId") == nil)
        // A look-alike host is another site
        let lookalike = ConnectionCookie(domain: ".notnetflix.com", expiresDate: nil, httpOnly: true, name: "NetflixId", path: "/", sameSite: nil, secure: true, value: "v")
        #expect(ConnectionCookie.session(of: [lookalike], domain: "netflix.com", sessionCookie: "NetflixId") == nil)
    }

    @Test func aCookieSendsEveryKeyTheStrictSchemaWantsNullsIncluded() throws {
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(Self.session)) as? [String: Any]

        #expect(json?.keys.sorted() == ["domain", "expiresDate", "httpOnly", "name", "path", "sameSite", "secure", "value"])
        #expect(json?["expiresDate"] is NSNull)
    }

    // MARK: Sign-in

    /// The review's bug: the session cookie lands before the profile picker,
    /// and a link made then imports the wrong profile.
    @Test func aSessionInTheJarIsNeverSentBeforeDone() async throws {
        let (h, model) = try await signedIn()
        await answer(h)
        let signIn = ConnectionSignIn(service: "netflix")

        await signIn.start(model: model)

        #expect(signIn.stage == .signingIn)
        #expect(await links(h).isEmpty)

        let expiry = try #require(signIn.code?.expiresAt)
        await signIn.finish(model: model, jar: { [Self.session, Self.elsewhere] }, now: Date(timeIntervalSince1970: expiry / 1000 - 60))

        #expect(signIn.outcome == .linked(profile: "Robin"))
        // The code held is the one linked: no second mint
        #expect(await h.server.requests.filter { $0.httpMethod == "POST" && $0.url?.path() == "/api/app/me/connections/link-code" }.count == 1)
        let sent = try #require(await links(h).first)
        let body = try #require(try JSONSerialization.jsonObject(with: sent.httpBody ?? Data()) as? [String: Any])
        #expect(body["code"] as? String == "4829")
        let cookies = try #require(body["cookies"] as? [[String: Any]])
        #expect(cookies.map { $0["name"] as? String } == ["NetflixId"])
    }

    @Test func doneWithoutASessionSaysSoAndSendsNothing() async throws {
        let (h, model) = try await signedIn()
        await answer(h)
        let signIn = ConnectionSignIn(service: "netflix")
        await signIn.start(model: model)

        await signIn.finish(model: model) { [Self.elsewhere] }

        #expect(signIn.stage == .refused("You\u{2019}re not signed in to Netflix yet. Sign in, then press Done."))
        #expect(signIn.outcome == nil)
        #expect(signIn.canFinish)
        #expect(await links(h).isEmpty)
    }

    @Test func aRefusedLinkShowsTheServersWordsAndDoneTriesAgain() async throws {
        let (h, model) = try await signedIn()
        await answer(h, link: Self.signedOut)
        let signIn = ConnectionSignIn(service: "netflix")
        await signIn.start(model: model)

        await signIn.finish(model: model) { [Self.session] }

        guard case let .refused(notice) = signIn.stage else {
            Issue.record("not refused: \(signIn.stage)")
            return
        }
        #expect(notice.contains("Finish signing in on netflix.com"))
        #expect(signIn.canFinish)

        await answer(h)
        await signIn.finish(model: model) { [Self.session] }

        #expect(signIn.outcome == .linked(profile: "Robin"))
        #expect(await links(h).count == 2)
    }

    @Test func aCodeThatRanOutIsMintedAgainBeforeTheLink() async throws {
        let (h, model) = try await signedIn()
        await answer(h)
        let signIn = ConnectionSignIn(service: "netflix")
        await signIn.start(model: model)
        let expiry = try #require(signIn.code?.expiresAt)

        await signIn.finish(model: model, jar: { [Self.session] }, now: Date(timeIntervalSince1970: expiry / 1000 + 1))

        let mints = await h.server.requests.filter { $0.url?.path() == "/api/app/me/connections/link-code" && $0.httpMethod == "POST" }
        #expect(mints.count == 2)
        #expect(signIn.outcome == .linked(profile: "Robin"))
    }

    @Test func closingBeforeTheLinkStopsTheCode() async throws {
        let (h, model) = try await signedIn()
        await answer(h)
        let signIn = ConnectionSignIn(service: "netflix")
        await signIn.start(model: model)

        await signIn.cancel(model: model)

        #expect(signIn.outcome == .cancelled)
        let cancel = try #require(await h.server.requests.first { $0.httpMethod == "DELETE" && $0.url?.path() == "/api/app/me/connections/link-code" })
        #expect(try JSONDecoder().decode([String: String].self, from: cancel.httpBody ?? Data()) == ["code": "4829"])
        // Done after a close does nothing
        await signIn.finish(model: model) { [Self.session] }
        #expect(await links(h).isEmpty)
    }

    @Test func aMintThatFailsEndsTheSignInBeforeAnythingOpens() async throws {
        let (h, model) = try await signedIn()
        await h.server.answerAPI { _ in (400, [:], Data(#"{"error":"InvalidRequest"}"#.utf8)) }
        let signIn = ConnectionSignIn(service: "disney")

        await signIn.start(model: model)

        #expect(signIn.signIn == nil)
        if case .failed = signIn.outcome {} else { Issue.record("not failed: \(String(describing: signIn.outcome))") }
    }

    @Test func aLinkThatSucceedsDropsTheKeptPage() async throws {
        let (h, model) = try await signedIn()
        await answer(h)

        let reply = try await model.linkConnection("netflix", code: "4829", cookies: [Self.session])

        #expect(reply.ok)
        #expect(model.cached(ConnectedApps.connectedApps) == nil)
    }
}

/// The session's end forgets every sign-in store the device kept, and has
/// done so before anyone hears the session ended: signing out and deleting
/// the account both end it that way.
struct ConnectionStoresEndWithTheSessionTests {
    @Test func theSessionsEndForgetsTheStoresBeforeItIsHeard() async throws {
        let h = Harness()
        try await h.signIn()
        // No model listens here, so this is the end's one listener
        let heard = Task { () -> Int? in
            for await _ in h.services.ended { return h.forgotConnections.count }
            return nil
        }

        await h.services.endSession()

        #expect(await heard.value == 1)
    }

    @Test func signingOutForgetsTheStores() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = await h.model()
        await model.refresh()

        await model.signOut()

        #expect(h.forgotConnections.count == 1)
    }

    @Test func deletingTheAccountForgetsTheStores() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = await h.model()
        await model.refresh()
        await h.server.answerAPI { _ in (202, [:], Data()) }

        #expect(await model.deleteAccount(confirm: "alex") == .deleted)

        #expect(h.forgotConnections.count == 1)
    }
}
