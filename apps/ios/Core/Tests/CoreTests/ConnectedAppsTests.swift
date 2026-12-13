import Core
import Foundation
import Testing

/// Settings' Connected apps: the server's answers as the contract holds them
/// (today's and a later server's), the rules of handing a web view's session
/// over, the How far back and moment rules replayed from the web's own
/// tables (`contract/rules`), and the writes.
@MainActor
struct ConnectedAppsTests {
    private static let decoder = JSONDecoder()

    // MARK: Contract

    @Test(arguments: ["app", "app-future"])
    func everyPageDecodes(_ generation: String) throws {
        try decodeAll(ConnectedApps.self, generation, "connections")
    }

    @Test(arguments: ["app", "app-future"])
    func everyLinkCodeDecodes(_ generation: String) throws {
        try decodeAll(ConnectionLinkCode.self, generation, "connections-link-code")
    }

    @Test(arguments: ["app", "app-future"])
    func everyLinkReplyDecodes(_ generation: String) throws {
        try decodeAll(ConnectionLinkReply.self, generation, "connections-link")
    }

    @Test(arguments: ["app", "app-future"])
    func everySyncReplyDecodes(_ generation: String) throws {
        try decodeAll(ConnectionSyncReply.self, generation, "connections-sync")
    }

    @Test(arguments: ["app", "app-future"])
    func everyDisconnectDecodes(_ generation: String) throws {
        try decodeAll(ConnectionDisconnected.self, generation, "connections-disconnected")
    }

    @Test func aPageWhereNothingIsLinkedSaysSoPerCard() throws {
        let page = try decode(ConnectedApps.self, "app/connections/none.json")

        #expect(page.lede == "Your streaming services mark episodes watched here.")
        #expect(page.cards.map(\.id) == ["netflix", "disney", "appletv", "paramount", "prime", "hbomax", "bbc"])
        // The member's own four, then the rest
        #expect(page.more == 4)
        #expect(page.summary == "Netflix, Prime Video and more")
        let netflix = try #require(page.cards.first)
        #expect(netflix.state == .notConnected)
        #expect(!netflix.connected)
        #expect(netflix.pill == nil)
        #expect(netflix.statusText == "Not connected")
        #expect(!netflix.isLive)
        #expect(netflix.syncLine.text == "No sync has run yet.")
        #expect(!netflix.syncNow)
        // The app's steps name no extension or browser
        #expect(!netflix.steps.joined(separator: " ").contains("extension"))
        #expect(netflix.steps.first == "Press Connect, then sign in to Netflix in the page that opens.")
        #expect(netflix.site == "netflix.com")
        // Disney+ syncs at Sync now only
        #expect(page.cards[1].manualSync)
    }

    @Test func aLinkedPageReadsAsTheWebWordsEachCard() throws {
        let page = try decode(ConnectedApps.self, "app/connections/linked.json")
        func card(_ id: String) throws -> ConnectionCard {
            try #require(page.cards.first { $0.id == id })
        }

        // Problems first, then linked, then the rest: "More you can connect" is over the unlinked ones
        #expect(page.cards.map(\.id) == ["hbomax", "bbc", "netflix", "disney", "paramount", "appletv", "prime"])
        #expect(page.more == 6)
        #expect(page.summary == "HBO Max sync stopped · +1 more")

        let netflix = try card("netflix")
        #expect(netflix.state == .live)
        #expect(netflix.isLive)
        #expect(netflix.mark == .receiving)
        #expect(netflix.pill == .connected)
        #expect(netflix.statusStrong)
        #expect(netflix.statusText == "Syncing · Robin · last sync ")
        #expect(netflix.statusAt == 1794481200000)
        #expect(netflix.syncLine.text == "37 new episodes · 1,203 already watched")
        #expect(netflix.profileLine == "Robin · 5,341 episodes in its history")
        #expect(!netflix.syncNow)
        #expect(netflix.latest?.title == "The Bear")

        // Signed out: a problem to see at a glance, its line quiet (the reconnect block says it)
        let bbc = try card("bbc")
        #expect(bbc.state == .signedOut)
        #expect(bbc.reconnecting)
        #expect(bbc.pill == .needsYou)
        #expect(bbc.statusText == "Signed out · reconnect")
        #expect(bbc.syncLine.text == "")
        #expect(bbc.reconnect.hasPrefix("BBC iPlayer signed this connection out"))
        // Signed out, Connect again leads: there is no Sync now to fail with no session
        #expect(bbc.syncNow == false)
        #expect(!bbc.offersSyncNow)

        // A stopped run: the line and the pill say so together
        let hbomax = try card("hbomax")
        #expect(hbomax.stopped)
        #expect(hbomax.pill == .syncStopped)
        #expect(hbomax.statusText == "Sync stopped · last full sync ")
        #expect(hbomax.toReview == 3)
        #expect(hbomax.reviewHref == "/settings/connected-apps?app=hbomax")

        // The manual-sync service may sync again in ten minutes
        let disney = try card("disney")
        #expect(disney.manualSync)
        #expect(disney.againAt == 1794485100000)
        #expect(disney.offersSyncNow)

        // Linked, its first sync not started: it asks how far back
        let paramount = try card("paramount")
        #expect(paramount.state == .waiting)
        #expect(paramount.mark == .waiting)
        #expect(paramount.asksScope)
        #expect(paramount.resumeFrom == 1793620800000)
        #expect(paramount.statusText == "Waiting for the first sync · Avery")
        #expect(paramount.offersSyncNow)
    }

    @Test func aLaterServersPageKeepsItsNewCardAndDrawsAnUnknownStateAsLinked() throws {
        let page = try decode(ConnectedApps.self, "app-future/connections/new-fields.json")

        // A service this build doesn't know still draws: everything it needs came along
        let peacock = try #require(page.cards.first { $0.id == "peacock" })
        #expect(peacock.name == "Peacock")
        #expect(peacock.steps == ["Press Connect, then sign in to Peacock in the page that opens."])
        let prime = try #require(page.cards.first { $0.id == "prime" })
        #expect(prime.state == .unknown)
        // How far back's definitions and the card to open came along too
        let paramount = try #require(page.cards.first { $0.id == "paramount" })
        #expect(paramount.scope?.choices.map(\.id) == ["last", "1m", "3m", "year"])
        #expect(paramount.scope?.first == .lastSync)
        #expect(prime.scope == nil)
        #expect(page.needingYou == "bbc")
        #expect(page.cardToOpen(asked: nil) == "bbc")
        // Linked, as it says itself: never left "Not connected" for a word this build doesn't know
        #expect(prime.isLive)
        #expect(prime.mark == .unknown)
        #expect(prime.pill == nil)
        // The known cards read on, new keys and all
        #expect(page.cards.first { $0.id == "netflix" }?.syncLine.text == "37 new episodes · 1,203 already watched")
    }

    @Test func oneUnreadableCardIsLeftOutAndANoneReadablePageFails() throws {
        let some = try Self.decoder.decode(
            ConnectedApps.self,
            from: Data(#"{"lede":"…","more":0,"services":[{"id":"x"},{"id":"netflix","name":"Netflix","state":"none"}],"summary":"…"}"#.utf8)
        )
        #expect(some.cards.map(\.id) == ["netflix"])
        // Nothing to draw is a failed page, not "nothing to connect"
        #expect(throws: DecodingError.self) {
            try Self.decoder.decode(ConnectedApps.self, from: Data(#"{"lede":"…","more":0,"services":[{"id":"x"}],"summary":"…"}"#.utf8))
        }
    }

    @Test func theCardThatOpensOnArrivalIsTheOneAskedForOrTheFirstThatNeedsTheViewer() throws {
        let linked = try decode(ConnectedApps.self, "app/connections/linked.json")
        // Problems first, so the first of them: HBO Max's stopped sync
        #expect(linked.cardToOpen(asked: nil) == "hbomax")
        // A link's own pick wins, when the page holds it
        #expect(linked.cardToOpen(asked: "netflix") == "netflix")
        // A service the page doesn't have asks for nothing special
        #expect(linked.cardToOpen(asked: "plex") == "hbomax")
        // Nothing linked, nothing to do
        #expect(try decode(ConnectedApps.self, "app/connections/none.json").cardToOpen(asked: nil) == nil)
        #expect(try decode(ConnectedApps.self, "app/connections/none.json").cardToOpen(asked: "prime") == "prime")
    }

    // MARK: The link code

    @Test func aCodeSaysWhereToOpenAndWhatToRead() throws {
        let netflix = try decode(ConnectionLinkCode.self, "app/connections-link-code/netflix.json")
        #expect(netflix.code == "4829")
        #expect(netflix.expiresAt == 1794485100000)
        #expect(netflix.signIn.reading == .cookies(domain: "netflix.com", session: "NetflixId"))
        #expect(netflix.signIn.url.absoluteString == "https://www.netflix.com/")

        let disney = try decode(ConnectionLinkCode.self, "app/connections-link-code/disney-sync.json")
        guard case let .storage(storage) = disney.signIn.reading else {
            Issue.record("Disney+ keeps its sign-in in the site's storage")
            return
        }
        #expect(storage.origin == "https://www.disneyplus.com")
        // The extension's own read, as the server hands it over: the script, and what it takes
        #expect(storage.read.script.hasPrefix("const renew = async (clientId, renewal) => {"))
        #expect(storage.read.script.hasSuffix("\n};\nreturn JSON.stringify(await renew(clientId, renewal));"))
        #expect(storage.read.arguments["clientId"] == .string("disney-svod-3d9324fc"))
        let renewal = try #require(storage.read.arguments["renewal"]?.objectValue)
        let headers = try #require(renewal["headers"]?.objectValue)
        #expect(headers["x-bamsdk-client-id"] == storage.read.arguments["clientId"])
        #expect(renewal["url"] == .string("https://disney.api.edge.bamgrid.com/graph/v1/device/graphql"))
        #expect(storage.read.failed.noProfile == "Choose a Disney+ profile first.")
        #expect(disney.signIn.url.absoluteString == "https://www.disneyplus.com/home")
    }

    @Test func aCodeNeverOpensAPageThatIsNothttps() throws {
        let json = #"{"code":"4829","expiresAt":1,"signIn":{"url":"http://www.netflix.com/","cookieDomain":"netflix.com","sessionCookie":"NetflixId","storage":null}}"#
        #expect(throws: DecodingError.self) {
            try Self.decoder.decode(ConnectionLinkCode.self, from: Data(json.utf8))
        }
    }

    @Test func theLinksAnswerIsAVerdictEitherWay() throws {
        #expect(try decode(ConnectionLinkReply.self, "app/connections-link/linked.json") == .linked(profile: "Robin"))
        #expect(try decode(ConnectionLinkReply.self, "app-future/connections-link/ok-new-fields.json") == .linked(profile: "Robin"))
        let signedOut = try decode(ConnectionLinkReply.self, "app/connections-link/signed-out.json")
        #expect(signedOut == .refused(ConnectionLinkRefusal(
            reason: .signedOut,
            notice: "Netflix didn’t accept this sign-in. Finish signing in on netflix.com, then try again."
        )))
        // A reason this build doesn't know: its notice is said all the same
        let later = try decode(ConnectionLinkReply.self, "app-future/connections-link/new-reason.json")
        #expect(later == .refused(ConnectionLinkRefusal(
            reason: .unknown,
            notice: "Peacock isn’t available where you are, so this account can’t be linked."
        )))

        #expect(try decode(ConnectionSyncReply.self, "app/connections-sync/queued.json").state == .queued)
        #expect(try decode(ConnectionSyncReply.self, "app/connections-sync/running.json").state == .running)
        #expect(try decode(ConnectionSyncReply.self, "app-future/connections-sync/new-state.json").state == .unknown)
        #expect(try decode(ConnectionDisconnected.self, "app/connections-disconnected/kept.json").removedAt == nil)
        #expect(try decode(ConnectionDisconnected.self, "app/connections-disconnected/removed.json").removedAt == 2)
        #expect(try decode(ConnectionDisconnected.self, "app-future/connections-disconnected/new-fields.json").removedAt == nil)
    }

    // MARK: Reading a web view's session

    private func cookie(_ name: String, _ domain: String, value: String = "v=2") -> ConnectionCookie {
        ConnectionCookie(
            domain: domain,
            expiresDate: 1797000000,
            httpOnly: true,
            name: name,
            path: "/",
            sameSite: nil,
            secure: true,
            value: value
        )
    }

    @Test func theServiceIsLinkedOnceItsSessionCookieIsThere() {
        let session = cookie("NetflixId", ".netflix.com")
        let foot = cookie("flwssn", ".www.netflix.com")
        // The way to Netflix never signs in with an Apple ID or an Amazon account: those stay in the app
        let others = [cookie("myacinfo", ".idmsa.apple.com"), cookie("session-id", ".amazon.com")]
        let netflix = (domain: "netflix.com", session: "NetflixId")

        #expect(ConnectionSession.cookies([session, foot] + others, domain: netflix.domain, session: netflix.session) == [session, foot])
        // Not yet: the service sets cookies before the member is in
        #expect(ConnectionSession.cookies([foot] + others, domain: netflix.domain, session: netflix.session) == nil)
        // A look-alike domain is another site
        #expect(ConnectionSession.cookies([cookie("NetflixId", ".notnetflix.com")], domain: netflix.domain, session: netflix.session) == nil)
        // Paramount+ reads its host alone; HBO Max its API's domain
        #expect(
            ConnectionSession.cookies(
                [cookie("CBS_COM", "www.paramountplus.com"), cookie("x", ".paramountplus.com")],
                domain: "www.paramountplus.com",
                session: "CBS_COM"
            ) == [cookie("CBS_COM", "www.paramountplus.com")]
        )
        #expect(ConnectionSession.cookies([cookie("st", ".hbomax.com")], domain: "api.hbomax.com", session: "st") == nil)
    }

    @Test func aCookieOfTheWebViewIsWrittenAsTheAPIReadsIt() throws {
        let lasting = try #require(HTTPCookie(properties: [
            .domain: ".netflix.com", .path: "/", .name: "NetflixId", .value: "v=2", .secure: "TRUE", .version: "0",
            HTTPCookiePropertyKey.sameSitePolicy: "lax",
            .expires: Date(timeIntervalSince1970: 1797000000),
        ]))
        let sent = ConnectionCookie(lasting)
        // An expiry in seconds since the epoch, as Chrome writes it
        #expect(sent.domain == ".netflix.com")
        #expect(sent.expiresDate == 1797000000)
        #expect(!sent.httpOnly)
        #expect(sent.sameSite == "lax")
        #expect(sent.secure)
        #expect(sent.value == "v=2")
        // The API's fields, and only those
        let fields = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(sent)) as? [String: Any])
        #expect(Set(fields.keys) == ["domain", "expiresDate", "httpOnly", "name", "path", "sameSite", "secure", "value"])

        // As the web view's jar hands it on: HttpOnly is only set by the site's own header
        let site = try #require(URL(string: "https://www.primevideo.com/"))
        let session = try #require(HTTPCookie.cookies(
            withResponseHeaderFields: ["Set-Cookie": "session-token=x; Domain=www.primevideo.com; Path=/; Secure; HttpOnly; SameSite=None"],
            for: site
        ).first)
        // A session cookie has no expiry; Chrome's "no restriction" is WebKit's "none"
        #expect(ConnectionCookie(session).expiresDate == nil)
        #expect(ConnectionCookie(session).sameSite == "no_restriction")
        #expect(ConnectionCookie(session).httpOnly)
    }

    @Test func aStorageReadIsTheTokenOrWhyNot() throws {
        let token = ConnectionStorage(accessToken: "a.b.c", country: "GB", kids: false, profileId: "p-1")
        #expect(try StorageRead(json: #"{"access":{"accessToken":"a.b.c","country":"GB","kids":false,"profileId":"p-1"}}"#) == .access(token))
        #expect(try StorageRead(json: #"{"access":{"accessToken":"a.b.c","country":null,"kids":true,"profileId":"p-1"}}"#) == .access(ConnectionStorage(accessToken: "a.b.c", country: nil, kids: true, profileId: "p-1")))
        #expect(try StorageRead(json: #"{"reason":"no-profile"}"#) == .failed(.noProfile))
        #expect(try StorageRead(json: #"{"reason":"signed-out"}"#) == .failed(.signedOut))
    }

    @Test func thePageIsAskedWithTheCodesOwnScriptAndWhatItTakes() async throws {
        let page = FakePage()
        let code = try decode(ConnectionLinkCode.self, "app/connections-link-code/disney-sync.json")
        guard case let .storage(storage) = code.signIn.reading else {
            Issue.record("Disney+ keeps its sign-in in the site's storage")
            return
        }
        page.answer = #"{"access":{"accessToken":"a.b.c","country":"GB","kids":false,"profileId":"p-1"}}"#

        let read = try await ConnectionStorageRead.read(storage, in: page)

        #expect(read == .access(ConnectionStorage(accessToken: "a.b.c", country: "GB", kids: false, profileId: "p-1")))
        // The script as it came, and what it takes as the body reads it: an object, never its JSON as text
        let script = try #require(page.script)
        #expect(script == storage.read.script)
        let arguments = try #require(page.arguments)
        #expect((arguments["clientId"] as? String) == storage.read.arguments["clientId"]?.stringValue)
        let renewal = try #require(arguments["renewal"] as? [String: Any])
        #expect((renewal["clientKey"] as? String) == storage.read.arguments["renewal"]?.objectValue?["clientKey"]?.stringValue)
        #expect((renewal["url"] as? String) == "https://disney.api.edge.bamgrid.com/graph/v1/device/graphql")
        let headers = try #require(renewal["headers"] as? [String: String])
        #expect(headers["x-bamsdk-client-id"] == "disney-svod-3d9324fc")
        #expect(headers.count == 7)

        // The extension's own read, standing alone in the page, handed its inputs and answering as JSON. The body takes them by name: WebKit gives a function body no `arguments` object
        #expect(script.hasPrefix("const renew = async (clientId, renewal) => {\n  const ACCESS = '__bam_sdk_access--';"))
        #expect(script.hasSuffix("\n};\nreturn JSON.stringify(await renew(clientId, renewal));"))
        #expect(!script.contains("arguments."), "the body's arguments come by name")
        // What leaves the page is the access token and the session's facts: the refresh token stays
        #expect(script.contains("return { access: { accessToken, country, kids, profileId } };"))
        // Once: nothing else leaves the page
        #expect(script.components(separatedBy: "return { access:").count == 2)

        page.answer = NSNull()
        await #expect(throws: ConnectionStorageRead.Failure.self) {
            try await ConnectionStorageRead.read(storage, in: page)
        }
    }

    @Test func aScriptsArgumentIsAnyJSON() throws {
        let values = try JSONDecoder().decode(
            [String: ScriptValue].self,
            from: Data(#"{"a":null,"b":true,"c":1.5,"d":"s","e":[1,"x"],"f":{"g":"h"}}"#.utf8)
        )
        #expect(values == [
            "a": .null, "b": .bool(true), "c": .number(1.5), "d": .string("s"),
            "e": .array([.number(1), .string("x")]), "f": .object(["g": .string("h")]),
        ])
        // What a caller reads off one
        #expect(values["d"]?.stringValue == "s")
        #expect(values["a"]?.objectValue == nil)
        #expect(values["f"]?.objectValue?["g"] == .string("h"))
    }

    @Test func theStatusIsReadOftenInASyncsFirstMinuteThenEveryHalfMinute() {
        #expect(ConnectionSession.pollDelay(elapsed: .seconds(0)) == .seconds(5))
        #expect(ConnectionSession.pollDelay(elapsed: .seconds(59)) == .seconds(5))
        #expect(ConnectionSession.pollDelay(elapsed: .seconds(60)) == .seconds(30))
        #expect(ConnectionSession.pollDelay(elapsed: .seconds(3600)) == .seconds(30))
    }

    // MARK: How far back and moments (the web's rules, replayed)

    private struct Rule<Case: Decodable>: Decodable {
        let cases: [Case]
    }

    private struct DefaultSinceCase: Decodable {
        let definitions: SinceScope
        let expected: Double
        let now: Double
        let resumeFrom: Double?
        let zone: String
    }

    private struct SinceChoicesCase: Decodable {
        struct Expected: Decodable {
            let day: Double
            let key: String
            let label: String
        }

        let definitions: SinceScope
        let expected: [Expected]
        let now: Double
        let resumeFrom: Double?
        let zone: String
    }

    private struct SinceButtonCase: Decodable {
        let day: Double
        let expected: String
        let now: Double
        let zone: String
    }

    private struct SinceChoiceCase: Decodable {
        let day: Double
        let expected: String
        let zone: String
    }

    private struct SinceLineCase: Decodable {
        struct Scope: Decodable {
            let kind: String
            let since: Double?
        }

        let definitions: SinceScope
        let expected: String
        let everything: String?
        let resumeFrom: Double?
        let scope: Scope
        let total: Int?
        let zone: String
    }

    private struct MomentCase: Decodable {
        let at: Double
        let expected: String
        let now: Double
        let style: String
        let zone: String
    }

    private func cases<Case: Decodable>(_ rule: String, in folder: String, as type: Case.Type) throws -> [Case] {
        try Self.decoder.decode(Rule<Case>.self, from: Contract.data("rules/\(folder)/\(rule).json")).cases
    }

    private func zone(_ name: String) throws -> TimeZone {
        try #require(TimeZone(identifier: name), "No zone \(name)")
    }

    private func date(_ ms: Double) -> Date {
        Date(epochMs: ms)
    }

    @Test func defaultSinceMatchesTheWeb() throws {
        for c in try cases("defaultSince", in: "connected-apps", as: DefaultSinceCase.self) {
            let answer = SyncScope.defaultSince(scope: c.definitions, now: date(c.now), resumeFrom: c.resumeFrom.map(date), zone: try zone(c.zone))
            #expect(answer == date(c.expected), "now \(c.now), resumeFrom \(String(describing: c.resumeFrom)), \(c.zone)")
        }
    }

    @Test func sinceChoicesMatchTheWeb() throws {
        for c in try cases("sinceChoices", in: "connected-apps", as: SinceChoicesCase.self) {
            let answer = SyncScope.sinceChoices(scope: c.definitions, now: date(c.now), resumeFrom: c.resumeFrom.map(date), zone: try zone(c.zone))
            #expect(answer.map(\.day) == c.expected.map { date($0.day) }, "\(c.zone)")
            #expect(answer.map(\.key) == c.expected.map(\.key), "\(c.zone)")
            #expect(answer.map(\.label) == c.expected.map(\.label), "\(c.zone)")
        }
    }

    @Test func theDayButtonsWordsMatchTheWeb() throws {
        for c in try cases("formatSinceButton", in: "connected-apps", as: SinceButtonCase.self) {
            #expect(SyncScope.buttonWords(day: date(c.day), now: date(c.now), zone: try zone(c.zone)) == c.expected, "\(c.zone)")
        }
    }

    @Test func theQuickDaysWordsMatchTheWeb() throws {
        for c in try cases("formatSinceChoice", in: "connected-apps", as: SinceChoiceCase.self) {
            #expect(SyncScope.choiceWords(date(c.day), zone: try zone(c.zone)) == c.expected, "\(c.zone)")
        }
    }

    @Test func theHowFarBackLineMatchesTheWeb() throws {
        for c in try cases("sinceLine", in: "connected-apps", as: SinceLineCase.self) {
            let scope: ConnectionScope = c.scope.kind == "everything" ? .everything : .since(date(try #require(c.scope.since)))
            let answer = SyncScope.line(scope, scope: c.definitions, resumeFrom: c.resumeFrom.map(date), total: c.total, everything: c.everything, zone: try zone(c.zone))
            #expect(answer == c.expected, "\(c.scope.kind), \(c.zone)")
        }
    }

    @Test func aMomentMatchesTheWeb() throws {
        for c in try cases("formatMoment", in: "relative-date", as: MomentCase.self) {
            let style: RelativeDate.MomentStyle = switch c.style {
            case "at": .at
            case "day": .day
            case "day-first": .dayFirst
            default: .timeFirst
            }
            let answer = RelativeDate.moment(date(c.at), now: date(c.now), style: style, zone: try zone(c.zone))
            #expect(answer == c.expected, "\(c.style), \(c.zone)")
        }
    }

    // MARK: Writes

    /// A request's JSON body, decoded.
    private func object<T: Decodable>(_ type: T.Type, of request: URLRequest) throws -> T {
        try JSONDecoder().decode(type, from: #require(request.httpBody))
    }

    /// What a mint asks for: the service, and whether its code is to run a sync
    private struct Mint: Decodable {
        struct Sync: Decodable, Equatable {
            let since: Int?
        }

        let service: String
        /// A Sync now's body (`ConnectionSyncRequestSchema`), left out for a link
        let sync: Sync?
    }

    private struct LinkBody: Decodable {
        struct Cookie: Decodable {
            let domain: String
            let name: String
        }

        struct Storage: Decodable {
            let profileId: String
        }

        let code: String
        let cookies: [Cookie]
        let storage: Storage?
        let userAgent: String?
    }

    /// Requests the server had for `path`.
    private func requests(to path: String, in server: FakeServer) async -> [URLRequest] {
        await server.requests.filter { $0.url?.path == path }
    }

    @Test func aCodeIsMintedForTheService() async throws {
        let h = Harness()
        try await h.signIn()
        let code = fixture("app/connections-link-code/netflix.json")
        await h.server.answerAPI { request in
            guard request.url?.path == "/api/app/me/connections/link-code" else { return (404, [:], Data()) }
            return (200, [:], code)
        }
        let model = h.model()

        let minted = try await model.connectionLinkCode("netflix")

        #expect(minted.signIn.reading == .cookies(domain: "netflix.com", session: "NetflixId"))
        let requestSent = await requests(to: "/api/app/me/connections/link-code", in: h.server)
        let request = try #require(requestSent.last)
        #expect(request.httpMethod == "POST")
        // A link's code: nothing says a sync is to run
        let body = try object(Mint.self, of: request)
        #expect(body.service == "netflix")
        #expect(body.sync == nil)
    }

    @Test func aSyncNowMintsItsCodeToRunTheSync() async throws {
        let h = Harness()
        try await h.signIn()
        let code = fixture("app/connections-link-code/disney-sync.json")
        await h.server.answerAPI { _ in (200, [:], code) }

        _ = try await h.model().connectionLinkCode("disney", sync: .everything)
        let requestSent = await requests(to: "/api/app/me/connections/link-code", in: h.server)
        let request = try #require(requestSent.last)
        let body = try object(Mint.self, of: request)
        #expect(body.service == "disney")
        // The sync's own body: the whole history
        #expect(body.sync == .init(since: nil))

        // A first sync's How far back rides with it: the chosen day's start
        _ = try await h.model().connectionLinkCode("disney", sync: .since(Date(epochMs: 1793620800000)))
        let scopedSent = await requests(to: "/api/app/me/connections/link-code", in: h.server)
        let scoped = try object(Mint.self, of: try #require(scopedSent.last))
        #expect(scoped.sync == .init(since: 1_793_620_800_000))
    }

    @Test func aCodeMintRefusedReadsAsTheSyncsOwnState() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (409, [:], Data(#"{"error":"SyncRunning"}"#.utf8)) }
        await #expect(throws: LoadError.api(.syncRunning)) {
            try await model.connectionLinkCode("disney", sync: .everything)
        }

        await h.server.answerAPI { _ in return (429, [:], Data(#"{"error":"SyncTooSoon","retryAt":1794485100000}"#.utf8)) }
        await #expect(throws: LoadError.api(.syncTooSoon(retryAt: Date(epochMs: 1794485100000)))) {
            try await model.connectionLinkCode("disney", sync: .everything)
        }
        // Without the moment: the card's own line says when
        await h.server.answerAPI { _ in (429, [:], Data(#"{"error":"SyncTooSoon"}"#.utf8)) }
        await #expect(throws: LoadError.api(.syncTooSoon(retryAt: nil))) {
            try await model.connectionLinkCode("disney", sync: .everything)
        }
    }

    @Test func theLinkPostsTheCodeWithTheSessionsOwnCookies() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await h.server.answerAPI { _ in (200, [:], linked) }
        let model = h.model()

        let reply = try await model.linkConnection(
            "netflix",
            code: "4829",
            cookies: [cookie("NetflixId", ".netflix.com")],
            storage: nil,
            userAgent: "Mozilla/5.0 (iPhone)"
        )

        #expect(reply == .linked(profile: "Robin"))
        let requestSent = await requests(to: "/api/app/me/connections/netflix/link", in: h.server)
        let request = try #require(requestSent.last)
        // The API's test read takes its time: the request outwaits the app's usual 15 seconds
        #expect(request.timeoutInterval == 25)
        let sent = try object(LinkBody.self, of: request)
        #expect(sent.code == "4829")
        #expect(sent.userAgent == "Mozilla/5.0 (iPhone)")
        #expect(sent.cookies.map(\.name) == ["NetflixId"])
        // A cookie session has no storage, and no empty field for one
        #expect(sent.storage == nil)
    }

    @Test func aStorageSessionIsSentAsItself() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await h.server.answerAPI { _ in (200, [:], linked) }
        let model = h.model()

        _ = try await model.linkConnection(
            "disney",
            code: "7310",
            cookies: [],
            storage: ConnectionStorage(accessToken: "a.b.c", country: "GB", kids: false, profileId: "p-1"),
            userAgent: nil
        )

        let linkSent = await requests(to: "/api/app/me/connections/disney/link", in: h.server)
        let link = try #require(linkSent.last)
        let sent = try object(LinkBody.self, of: link)
        #expect(sent.cookies.isEmpty)
        #expect(sent.storage?.profileId == "p-1")
        #expect(sent.userAgent == nil)
    }

    @Test func aRefusedLinkIsTheVerdictNotAFailure() async throws {
        let h = Harness()
        try await h.signIn()
        let refused = fixture("app/connections-link/signed-out.json")
        await h.server.answerAPI { _ in (200, [:], refused) }

        let reply = try await h.model().linkConnection("netflix", code: "4829", cookies: [], storage: nil, userAgent: nil)

        #expect(reply == .refused(ConnectionLinkRefusal(
            reason: .signedOut,
            notice: "Netflix didn’t accept this sign-in. Finish signing in on netflix.com, then try again."
        )))
    }

    @Test func aFailedLinkIsAnyWritesFailure() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (502, [:], Data(#"{"error":"Failed"}"#.utf8)) }
        await #expect(throws: LoadError.api(.unexpectedStatus(502))) {
            try await h.model().linkConnection("netflix", code: "4829", cookies: [], storage: nil, userAgent: nil)
        }
    }

    @Test func aSyncNowSendsTheChosenDayAndTakesARunningSyncAsAsked() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (202, [:], Data(#"{"state":"queued"}"#.utf8)) }
        let model = h.model()

        let queued = try await model.syncConnection("paramount", since: Date(epochMs: 1793620800000))

        #expect(queued == ConnectionSyncReply(state: .queued))
        let requestSent = await requests(to: "/api/app/me/connections/paramount/sync", in: h.server)
        let request = try #require(requestSent.last)
        let first = try object([String: Int].self, of: request)
        #expect(first == ["since": 1793620800000])

        // A whole number, whatever the float's rounding
        _ = try await model.syncConnection("paramount", since: Date(epochMs: 1_793_620_800_400.4))
        let roundedSent = await requests(to: "/api/app/me/connections/paramount/sync", in: h.server)
        let rounded = try #require(roundedSent.last)
        let whole = try object([String: Int].self, of: rounded)
        #expect(whole == ["since": 1793620800400])

        // A sync already going is what was asked for
        await h.server.answerAPI { _ in (409, [:], Data(#"{"error":"SyncRunning"}"#.utf8)) }
        #expect(try await model.syncConnection("paramount") == ConnectionSyncReply(state: .running))

        await h.server.answerAPI { _ in return (429, [:], Data(#"{"error":"SyncTooSoon","retryAt":1794485100000}"#.utf8)) }
        await #expect(throws: LoadError.api(.syncTooSoon(retryAt: Date(epochMs: 1794485100000)))) {
            try await model.syncConnection("disney")
        }
    }

    @Test func aDisconnectSaysWhereTheServiceLeftTheListOrThatItStayed() async throws {
        let h = Harness()
        try await h.signIn()
        let page = fixture("app/connections/linked.json")
        await h.server.answerAPI { _ in (200, [:], page) }
        let model = h.model()
        _ = try await model.load(.connectedApps)
        #expect(model.cached(.connectedApps) != nil)

        let removed = fixture("app/connections-disconnected/removed.json")
        await h.server.answerAPI { _ in (200, [:], removed) }
        let answer = try await model.disconnectConnection("netflix", removingFromServices: true)
        #expect(answer.removedAt == 2)
        let requestSent = await requests(to: "/api/app/me/connections/netflix", in: h.server)
        let request = try #require(requestSent.last)
        #expect(request.httpMethod == "DELETE")
        #expect(request.url?.query == "remove=services")

        // No body to read (a 204): the card goes back to connecting all the same
        await h.server.answerAPI { _ in (204, [:], Data()) }
        let kept = try await model.disconnectConnection("netflix", removingFromServices: false)
        #expect(kept.removedAt == nil)
        let plainSent = await requests(to: "/api/app/me/connections/netflix", in: h.server)
        let plain = try #require(plainSent.last)
        #expect(plain.url?.query == nil)

        // The kept answers predate the link: the page reads again
        #expect(model.cached(.connectedApps) == nil)
        #expect(model.stored(.connectedApps) == nil)
    }

    @Test func undoPutsTheServiceBackWhereItLeft() async throws {
        let h = Harness()
        try await h.signIn()
        let page = fixture("app/settings-services/member.json")
        let kept = fixture("app/profile-watch-providers/kept.json")
        await h.server.answerAPI { request in (200, [:], request.httpMethod == "GET" ? page : kept) }
        let model = h.model()
        _ = try await model.load(.settingsServices(region: "GB"))

        let answer = try await model.keepConnectionInServices("netflix", at: 2, region: "GB")

        #expect(answer.services.contains { $0.connection == "netflix" })
        let requestSent = await requests(to: "/api/app/me/connections/netflix/keep", in: h.server)
        let request = try #require(requestSent.last)
        let body = try object([String: Int].self, of: request)
        #expect(body == ["at": 2])
        // The services page held on the device is the list the server kept
        let shown = try #require(model.stored(.settingsServices(region: "GB")))
        #expect(shown.selected.map(\.connection) == answer.services.map(\.connection))
    }

    @Test func aCancelIsBestEffort() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (503, [:], Data()) }

        await h.model().cancelConnectionLinkCode("4829")

        let requestSent = await requests(to: "/api/app/me/connections/link-code", in: h.server)

        let request = try #require(requestSent.last)
        #expect(request.httpMethod == "DELETE")
        #expect(try object([String: String].self, of: request) == ["code": "4829"])
    }

    @Test func thePageIsTheMembersOwnScreen() {
        let screen = Screen<ConnectedApps>.connectedApps
        #expect(screen.path == "/api/app/me/connections")
        #expect(screen.key == "me-connections")
    }

    // MARK: The sign-in's order

    /// A counter a server's closure can step.
    private final class Counter: @unchecked Sendable {
        private let lock = NSLock()
        private var value = 0

        func next() -> Int {
            lock.lock()
            defer { lock.unlock() }
            value += 1
            return value
        }
    }

    private func signInCard(_ id: String = "netflix") throws -> ConnectionCard {
        try #require(decode(ConnectedApps.self, "app/connections/none.json").cards.first { $0.id == id })
    }

    /// The Netflix sign-in: its code, then its link answered by `link`.
    /// A request sent on its own (a fire-and-forget), once it has arrived.
    private func selfRequest(to path: String, in server: FakeServer) async -> URLRequest? {
        for _ in 0..<100 {
            if let request = await requests(to: path, in: server).last(where: { $0.httpMethod == "DELETE" }) {
                return request
            }
            try? await Task.sleep(for: .milliseconds(10))
        }
        return nil
    }

    private func netflixServer(_ h: Harness, link: @escaping @Sendable (URLRequest) -> (Int, [String: String], Data)) async {
        let code = fixture("app/connections-link-code/netflix.json")
        await h.server.answerAPI { request in
            switch request.url?.path {
            case "/api/app/me/connections/link-code": (200, [:], code)
            case "/api/app/me/connections/netflix/link": link(request)
            default: (404, [:], Data())
            }
        }
    }

    private let netflixPath = "/api/app/me/connections/netflix/link"
    private let signedIn: ConnectionSessionRead = .cookies([ConnectionCookie(
        domain: ".netflix.com", expiresDate: 1797000000, httpOnly: true, name: "NetflixId", path: "/", sameSite: nil, secure: true, value: "v=2"
    )])

    @Test func thePageOpensOnACodeAndTheSessionLinksOnceItIsFound() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await netflixServer(h) { _ in (200, [:], linked) }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        let footOnly: ConnectionSessionRead = .cookies([cookie("flwssn", ".netflix.com")])

        #expect(signIn.stage == .minting)
        #expect(signIn.url == nil)
        await signIn.start(model: model)

        #expect(signIn.stage == .signingIn)
        #expect(signIn.url?.absoluteString == "https://www.netflix.com/")

        // The service's cookies, before the member is in: nothing happens, nothing is said
        await signIn.look(model: model, reader: { footOnly }, pressed: false)
        let links = await requests(to: netflixPath, in: h.server)
        #expect(signIn.stage == .signingIn)
        #expect(links.isEmpty)

        // Signed in: found by a look, linked without waiting for Done
        await signIn.look(model: model, reader: { signedIn }, pressed: false)

        #expect(signIn.outcome == .linked(profile: "Robin"))
        let linkSent = await requests(to: netflixPath, in: h.server)
        let link = try #require(linkSent.last)
        #expect(try object(LinkBody.self, of: link).code == "4829")
        // The page that was painted predates the link: the card reads again
        #expect(model.cached(.connectedApps) == nil)
    }

    @Test func doneWithNoSessionSaysSoAndStaysForAnotherTry() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await netflixServer(h) { _ in (200, [:], linked) }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: model)

        await signIn.look(model: model, reader: { nil }, pressed: true)

        #expect(signIn.stage == .refused(.notSignedIn))
        #expect(signIn.outcome == nil)
        // Still nothing: said again, the page kept
        await signIn.retry(model: model, reader: { nil }, now: Date(epochMs: 1))
        #expect(signIn.stage == .refused(.notSignedIn))
        // Signed in since: Done links
        await signIn.retry(model: model, reader: { signedIn }, now: Date(epochMs: 1))
        #expect(signIn.outcome == .linked(profile: "Robin"))
    }

    @Test func aRefusedLinkShowsTheServersWordsAndTriesAgainWithTheSameCode() async throws {
        let h = Harness()
        try await h.signIn()
        let refused = fixture("app/connections-link/signed-out.json")
        await netflixServer(h) { _ in (200, [:], refused) }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: model)

        await signIn.look(model: model, reader: { signedIn }, pressed: true)

        #expect(signIn.outcome == nil)
        let notice = ConnectionSignIn.Notice.words("Netflix didn’t accept this sign-in. Finish signing in on netflix.com, then try again.")
        #expect(signIn.stage == .refused(notice))
        // Tried again before the code ran out: the same code, read once more
        await signIn.retry(model: model, reader: { signedIn }, now: Date(epochMs: 1))
        #expect(signIn.stage == .refused(notice))
        let twice = await requests(to: netflixPath, in: h.server)
        #expect(twice.count == 2)
        let codes = try twice.map { try object(LinkBody.self, of: $0).code }
        #expect(codes == ["4829", "4829"])
    }

    @Test func aCodeThatRanOutIsMintedAnewOnTryAgain() async throws {
        let h = Harness()
        try await h.signIn()
        let first = fixture("app/connections-link-code/netflix.json")
        // The same sign-in, a code of its own
        let second = Data(try #require(String(data: first, encoding: .utf8)).replacingOccurrences(of: "\"4829\"", with: "\"7310\"").utf8)
        let refused = fixture("app/connections-link/signed-out.json")
        let linked = fixture("app/connections-link/linked.json")
        let mints = Counter()
        let links = Counter()
        await h.server.answerAPI { request in
            switch request.url?.path {
            case "/api/app/me/connections/link-code":
                return (200, [:], mints.next() == 1 ? first : second)
            case "/api/app/me/connections/netflix/link":
                // The service's read refused the first session
                return (200, [:], links.next() == 1 ? refused : linked)
            default:
                return (404, [:], Data())
            }
        }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: model)
        await signIn.look(model: model, reader: { signedIn }, pressed: true)
        guard case .refused = signIn.stage else {
            Issue.record("The refused link isn't shown as one: \(signIn.stage)")
            return
        }
        #expect(signIn.outcome == nil)

        // The first code's five minutes are over: a new one, then the page is read
        let again: ConnectionSessionRead = .cookies([cookie("NetflixId", ".netflix.com", value: "v=3")])
        await signIn.retry(model: model, reader: { again }, now: Date(epochMs: 1794485100001))

        #expect(signIn.outcome == .linked(profile: "Robin"))
        let linkSent = await requests(to: netflixPath, in: h.server)
        let link = try #require(linkSent.last)
        let sent = try object(LinkBody.self, of: link)
        #expect(sent.code == "7310")
    }

    @Test func aStorageSignInWaitsForTheProfileAndSaysWhyOnDone() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await h.server.answerAPI { request in
            switch request.url?.path {
            case "/api/app/me/connections/link-code": (200, [:], fixture("app/connections-link-code/disney-sync.json"))
            case "/api/app/me/connections/disney/link": (200, [:], linked)
            default: (404, [:], Data())
            }
        }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard("disney"), scope: .everything)
        await signIn.start(model: model)
        #expect(signIn.isSync)
        #expect(signIn.url?.absoluteString == "https://www.disneyplus.com/home")

        // Still on the profile picker: a look says nothing
        await signIn.look(model: model, reader: { .failed(.noProfile) }, pressed: false)
        #expect(signIn.stage == .signingIn)
        await signIn.look(model: model, reader: { .failed(.noProfile) }, pressed: true)
        #expect(signIn.stage == .refused(.storage(.noProfile)))

        // A profile picked: the token links, with no cookie at all
        let token: ConnectionSessionRead = .storage(ConnectionStorage(accessToken: "a.b.c", country: "GB", kids: false, profileId: "p-1"))
        await signIn.retry(model: model, reader: { token }, now: Date(epochMs: 1))
        #expect(signIn.outcome == .linked(profile: "Robin"))
        let linkSent = await requests(to: "/api/app/me/connections/disney/link", in: h.server)
        let link = try #require(linkSent.last)
        let sent = try object(LinkBody.self, of: link)
        #expect(sent.cookies.isEmpty)
        #expect(sent.storage?.profileId == "p-1")
    }

    @Test func aStorageReadSaysWhyInTheServersWords() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        // Before any code, and for a service read from its cookies: nothing to word
        #expect(ConnectionSignIn(card: try signInCard("disney")).words(for: .noProfile) == nil)
        await h.server.answerAPI { _ in (200, [:], fixture("app/connections-link-code/netflix.json")) }
        let cookies = ConnectionSignIn(card: try signInCard(), scope: nil)
        await cookies.start(model: model)
        #expect(cookies.code != nil)
        #expect(cookies.words(for: .noProfile) == nil)

        // Disney+'s read: worded by the server, as the code brought them
        await h.server.answerAPI { request in
            switch request.url?.path {
            case "/api/app/me/connections/link-code": (200, [:], fixture("app/connections-link-code/disney-sync.json"))
            default: (404, [:], Data())
            }
        }
        let signIn = ConnectionSignIn(card: try signInCard("disney"), scope: .everything)
        await signIn.start(model: model)
        #expect(signIn.words(for: .noProfile) == "Choose a Disney+ profile first.")
        #expect(signIn.words(for: .signedOut) == "Disney+ signed you out. Sign in again.")
        #expect(signIn.words(for: .testReadFailed) == "Disney+ couldn’t be reached. Try again.")
        // The page not being the service's is the app's alone to say
        #expect(signIn.words(for: .siteNotLoaded) == nil)
    }

    @Test func theCodeIsMintedOnceHoweverOftenThePageIsShown() async throws {
        let h = Harness()
        try await h.signIn()
        let code = fixture("app/connections-link-code/netflix.json")
        await h.server.answerAPI { _ in (200, [:], code) }
        let signIn = ConnectionSignIn(card: try signInCard())

        await signIn.start(model: h.model())
        // A fold hands the page to another form, which starts it in turn
        await signIn.start(model: h.model())

        let mintsSent = await requests(to: "/api/app/me/connections/link-code", in: h.server)
        #expect(mintsSent.count == 1)
        #expect(signIn.stage == .signingIn)
    }

    @Test func aMintRefusedEndsTheSignInQuietly() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (409, [:], Data(#"{"error":"SyncRunning"}"#.utf8)) }
        let signIn = ConnectionSignIn(card: try signInCard(), scope: .everything)

        await signIn.start(model: h.model())

        #expect(signIn.outcome == .failed(.api(.syncRunning)))
        #expect(signIn.failedQuietly)
        #expect(signIn.url == nil)
        // Nothing further happens for a page that never opened
        await signIn.look(model: h.model(), reader: { signedIn }, pressed: true)
        await signIn.retry(model: h.model(), reader: { signedIn })
        let mints = await requests(to: "/api/app/me/connections/link-code", in: h.server)
        let links = await requests(to: netflixPath, in: h.server)
        #expect(mints.count == 1)
        #expect(links.isEmpty)
        #expect(signIn.outcome == .failed(.api(.syncRunning)))
    }

    @Test func aLinkThatGotNoAnswerIsTriedAgainInTheSamePage() async throws {
        let h = Harness()
        try await h.signIn()
        let links = Counter()
        let linked = fixture("app/connections-link/linked.json")
        // The first answer never comes, the second lands
        await netflixServer(h) { _ in
            let status = links.next() == 1 ? 502 : 200
            return (status, [:], linked)
        }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: model)

        await signIn.look(model: model, reader: { signedIn }, pressed: true)
        #expect(signIn.stage == .refused(.unreachable))
        #expect(signIn.outcome == nil)

        await signIn.retry(model: model, reader: { signedIn }, now: Date(epochMs: 1))
        #expect(signIn.outcome == .linked(profile: "Robin"))
    }

    @Test func backingOutClosesAtOnceAndForgetsTheCode() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await netflixServer(h) { _ in (200, [:], linked) }
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: h.model())

        signIn.cancel(model: h.model())

        #expect(signIn.outcome == .cancelled)
        // A session that turns up after the member left links nothing
        await signIn.look(model: h.model(), reader: { signedIn }, pressed: true)
        // The forgetting is sent on its own: it arrives a moment later
        let forgotten = try #require(await selfRequest(to: "/api/app/me/connections/link-code", in: h.server))
        let body = try object([String: String].self, of: forgotten)
        #expect(body == ["code": "4829"])
        let links = await requests(to: netflixPath, in: h.server)
        #expect(links.isEmpty)
    }

    @Test func doneUnderTheLoopsOwnReadLinksOnce() async throws {
        let h = Harness()
        try await h.signIn()
        let linked = fixture("app/connections-link/linked.json")
        await netflixServer(h) { _ in (200, [:], linked) }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: model)
        // The page takes a while over both reads (a storage's can)
        let held = HeldRead(answer: signedIn)

        async let loop: Void = signIn.look(model: model, reader: { await held.read() }, pressed: false)
        async let done: Void = signIn.look(model: model, reader: { await held.read() }, pressed: true)
        _ = await (loop, done)

        // One link: a second with the same code would be refused as spent
        let links = await requests(to: netflixPath, in: h.server)
        #expect(links.count == 1)
        #expect(signIn.outcome == .linked(profile: "Robin"))
        #expect(signIn.stage == .linking)
    }

    @Test func doneOverARefusalIsNoReadAndSaysNothingNew() async throws {
        let h = Harness()
        try await h.signIn()
        await netflixServer(h) { _ in (502, [:], Data()) }
        let model = h.model()
        let signIn = ConnectionSignIn(card: try signInCard())
        await signIn.start(model: model)
        await signIn.look(model: model, reader: { signedIn }, pressed: false)
        #expect(signIn.stage == .refused(.unreachable))

        await signIn.look(model: model, reader: { nil }, pressed: true)

        // Not "not signed in" over the link's own words, and nothing more sent
        #expect(signIn.stage == .refused(.unreachable))
        let links = await requests(to: netflixPath, in: h.server)
        #expect(links.count == 1)
    }

    // MARK: Helpers

    /// A page both looks read at once: it answers when the second is in.
    @MainActor
    private final class HeldRead {
        private let answer: ConnectionSessionRead?
        private var waiters: [CheckedContinuation<ConnectionSessionRead?, Never>] = []

        init(answer: ConnectionSessionRead?) {
            self.answer = answer
        }

        func read() async -> ConnectionSessionRead? {
            await withCheckedContinuation { continuation in
                waiters.append(continuation)
                if waiters.count == 2 {
                    release()
                }
            }
        }

        private func release() {
            let held = waiters
            waiters = []
            for waiter in held {
                waiter.resume(returning: answer)
            }
        }
    }

    private func decode<T: Decodable>(_ type: T.Type, _ path: String) throws -> T {
        try Self.decoder.decode(type, from: Contract.data(path))
    }

    private func decodeAll<T: Decodable>(_ type: T.Type, _ generation: String, _ endpoint: String) throws {
        let files = try Contract.files(generation, endpoint)
        #expect(!files.isEmpty, "Missing fixtures for \(generation)/\(endpoint)")
        for file in files {
            #expect(throws: Never.self, "\(generation)/\(endpoint)/\(file.lastPathComponent)") {
                try Self.decoder.decode(type, from: Data(contentsOf: file))
            }
        }
    }
}

/// A fixture's bytes, for a server's closure (which can't throw).
private func fixture(_ path: String) -> Data {
    (try? Contract.data(path)) ?? Data()
}

/// A page standing in for the service's site.
@MainActor
private final class FakePage: ConnectionPageReading {
    var script: String?
    var arguments: [String: Any]?
    var answer: Any?

    func call(_ script: String, arguments: [String: Any]) async throws -> Any? {
        self.script = script
        self.arguments = arguments
        return answer
    }
}
