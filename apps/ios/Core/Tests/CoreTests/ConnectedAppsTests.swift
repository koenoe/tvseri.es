import Core
import Foundation
import Testing

/// Settings' Connected apps and its in-app Connect: the server's answers as
/// the contract holds them, and the sign-in's order of things, above all
/// that a session leaves the device only when the member presses Done.
@MainActor
struct ConnectedAppsTests {
    private static let decoder = JSONDecoder()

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

    /// The API as the sign-in meets it: the link's `answer`.
    private func answer(_ h: Harness, link answer: String = linked, linkStatus: Int = 200) async {
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/me/connections/netflix/link": (linkStatus, [:], Data(answer.utf8))
            default: (204, [:], Data())
            }
        }
    }

    /// Netflix's card while it isn't connected, with its sign-in
    private static func netflixSignIn() throws -> ConnectionCard.SignIn {
        let page = try decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/none.json"))
        return try #require(page.cards.first { $0.id == "netflix" }?.signIn)
    }

    private static let unreachable = "Couldn\u{2019}t reach tvseri.es. Check your connection and try again."

    private func netflix() throws -> ConnectionSignIn {
        ConnectionSignIn(service: "netflix", signIn: try Self.netflixSignIn(), unreachable: Self.unreachable)
    }

    private func links(_ h: Harness) async -> [URLRequest] {
        await h.server.requests.filter { $0.url?.path() == "/api/app/me/connections/netflix/link" }
    }

    // MARK: Contract

    @Test func everyPageAnswerDecodes() throws {
        let files = try Contract.files("app", "connections")
        #expect(files.map(\.lastPathComponent) == ["disney-extension.json", "first-sync.json", "linked.json", "none.json", "plex-receiving.json", "profile-changed.json", "signed-out.json", "stopped.json", "syncing.json"])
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
        #expect(card.profile?.line == "Robin · 1,203 episodes in its history")
        #expect(card.surface == .connected)
        #expect(card.status.dot == .receiving)
        #expect(card.disconnect?.label == "Disconnect")
        #expect(card.disconnect?.remove.first == false)
        let at = try #require(card.status.at)
        let london = try #require(TimeZone(identifier: "Europe/London"))
        let now = Date(timeIntervalSince1970: at / 1000 + 3600)
        #expect(card.statusLine(now: now, timeZone: london) == "Syncing · Robin · last sync today at 21:14")
        #expect(card.sync?.last?.line(now: now, timeZone: london) == "Last sync today at 21:14")
        #expect(page.groups.streaming.title == "Streaming services")
    }

    /// Disney+ links through the extension: its card says so in a fact and
    /// sits muted where the app can't connect it
    @Test func aServiceTheAppCantConnectCarriesItsFact() throws {
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/linked.json"))
        let disney = try #require(page.cards.first { $0.id == "disney" })
        #expect(disney.surface == .unavailable)
        #expect(disney.status.dot == .dash)
        #expect(disney.fact?.short == "Manual")
        #expect(disney.connect == nil)
    }

    /// A changed profile is linked and needs Connect again, with its sign-in
    @Test func aChangedProfileOffersConnectAgain() throws {
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/profile-changed.json"))
        let card = try #require(page.cards.first)
        #expect(card.isLinked)
        #expect(card.connect == "Connect again")
        #expect(card.signIn != nil)
    }

    @Test func aServiceThatSignedTheSessionOutOpensFirstAndAsksToConnectAgain() throws {
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/signed-out.json"))
        let card = try #require(page.cards.first)

        #expect(page.opens == "netflix")
        #expect(card.state == .signedOut)
        #expect(card.connect == "Connect again")
        #expect(card.reconnect != nil)
    }

    @Test func aCardToConnectCarriesTheSignInsDesktopBrowserAndWords() throws {
        let signIn = try Self.netflixSignIn()

        #expect(signIn.url == URL(string: "https://www.netflix.com/"))
        #expect(signIn.cookieDomain == "netflix.com")
        #expect(signIn.sessionCookie == "NetflixId")
        #expect(signIn.userAgent.contains("Macintosh"))
        #expect(signIn.words.title == "Connect Netflix")
    }

    /// Disney+ connects through the extension: its card says so, with no
    /// Connect; a link the extension made shows with Disconnect.
    @Test func disneyIsTheExtensionsWithNoConnectInTheApp() throws {
        let none = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/none.json"))
        let unlinked = try #require(none.cards.first { $0.id == "disney" })
        #expect(unlinked.connect == nil)
        #expect(unlinked.signIn == nil)
        #expect(unlinked.pill?.tone == .unavailable)
        #expect(unlinked.note?.contains("extension") == true)

        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/disney-extension.json"))
        let linked = try #require(page.cards.first { $0.id == "disney" })
        #expect(linked.isLinked)
        #expect(linked.connect == nil)
        #expect(linked.reconnect?.contains("through the extension") == true)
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
        let signIn = try netflix()

        #expect(signIn.stage == .signingIn)
        #expect(await links(h).isEmpty)

        await signIn.finish(model: model) { [Self.session, Self.elsewhere] }

        #expect(signIn.outcome == .linked(profile: "Robin"))
        let sent = try #require(await links(h).first)
        let body = try #require(try JSONSerialization.jsonObject(with: sent.httpBody ?? Data()) as? [String: Any])
        // The member's token says whose it is: no code
        #expect(body.keys.sorted() == ["cookies"])
        let cookies = try #require(body["cookies"] as? [[String: Any]])
        #expect(cookies.map { $0["name"] as? String } == ["NetflixId"])
    }

    @Test func doneWithoutASessionSaysSoAndSendsNothing() async throws {
        let (h, model) = try await signedIn()
        await answer(h)
        let signIn = try netflix()

        await signIn.finish(model: model) { [Self.elsewhere] }

        #expect(signIn.stage == .refused("You\u{2019}re not signed in to Netflix yet. Sign in, then press Done."))
        #expect(signIn.outcome == nil)
        #expect(signIn.canFinish)
        #expect(await links(h).isEmpty)
    }

    @Test func aRefusedLinkShowsTheServersWordsAndDoneTriesAgain() async throws {
        let (h, model) = try await signedIn()
        await answer(h, link: Self.signedOut)
        let signIn = try netflix()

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

    @Test func aLinkWithNoAnswerSaysSoAndDoneTriesAgain() async throws {
        let (h, model) = try await signedIn()
        await answer(h, link: #"{"error":"Failed"}"#, linkStatus: 502)
        let signIn = try netflix()

        await signIn.finish(model: model) { [Self.session] }

        #expect(signIn.stage == .refused(Self.unreachable))
        #expect(signIn.canFinish)
    }

    @Test func closingBeforeTheLinkSendsNothingThenOrLater() async throws {
        let (h, model) = try await signedIn()
        await answer(h)
        let signIn = try netflix()

        signIn.cancel()

        #expect(signIn.outcome == .cancelled)
        await signIn.finish(model: model) { [Self.session] }
        #expect(await h.server.requests.filter { $0.url?.path().hasPrefix("/api/app/me/connections") == true }.isEmpty)
    }

    @Test func aLinkThatSucceedsDropsTheKeptPage() async throws {
        let (h, model) = try await signedIn()
        await answer(h)

        let reply = try await model.linkConnection("netflix", cookies: [Self.session])

        #expect(reply.ok)
        #expect(model.cached(ConnectedApps.connectedApps) == nil)
    }

    /// A wrapped status line never starts with its separator: the dot binds
    /// to the part before it and the line may break after it
    @Test func aStatusLineKeepsEachDotWithThePartBeforeIt() {
        #expect(MiddleDot.keptWithPartBefore("Waiting for the first sync · Robin") == "Waiting for the first sync\u{00A0}· Robin")
        #expect(MiddleDot.keptWithPartBefore("Syncing · Robin · last sync today") == "Syncing\u{00A0}· Robin\u{00A0}· last sync today")
        #expect(MiddleDot.keptWithPartBefore("Not connected") == "Not connected")
    }

    @Test func everyDetailAnswerDecodes() throws {
        let files = try Contract.files("app", "connection-detail")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(file.lastPathComponent)") {
                try Self.decoder.decode(ConnectionDetail.self, from: Data(contentsOf: file))
            }
        }
    }

    /// The live list's marks are `day-first`, worded on the device's clock
    @Test func aLiveCardsActivityReadsWithItsMarks() throws {
        let detail = try Self.decoder.decode(ConnectionDetail.self, from: Contract.data("app/connection-detail/live.json"))
        let activity = try #require(detail.activity)
        #expect(activity.marks.count >= activity.latestCount)
        #expect(activity.words.onDay("Fri Nov 13") == "Netflix marks on Fri Nov 13")
        let first = try #require(activity.marks.first)
        #expect(first.at.style == .dayFirst)
        let london = try #require(TimeZone(identifier: "Europe/London"))
        #expect(first.at.line(now: first.at.date, timeZone: london).hasPrefix("Today, "))
    }

    /// Disconnect's two answers: plain, and also out of Your services with Undo
    @Test func aDisconnectSaysWhatItDidAndWhetherItCanBeUndone() throws {
        let plain = try Self.decoder.decode(ConnectionDisconnected.self, from: Contract.data("app/connections-disconnect/disconnected.json"))
        #expect(plain.removedAt == nil)
        #expect(plain.toast.undo == nil)
        let removed = try Self.decoder.decode(ConnectionDisconnected.self, from: Contract.data("app/connections-disconnect/removed.json"))
        #expect(removed.removedAt == 2)
        #expect(removed.toast.undo == "Undo")
    }

    /// Forget's row leaves at once; the last one takes the list with it
    @Test func forgettingATitleTakesItsRowAndTheLastTakesTheList() throws {
        let detail = try Self.decoder.decode(ConnectionDetail.self, from: Contract.data("app/connection-detail/not-this-show.json"))
        let item = try #require(detail.notThisShow?.items.first)
        #expect(detail.forgetting(seriesId: item.seriesId, title: "other").notThisShow == detail.notThisShow)
        #expect(detail.forgetting(seriesId: item.seriesId, title: item.title).notThisShow == nil)
    }

    /// The open card's detail is read again when a run lands or the link
    /// changes, never on a poll that only moved the run along
    @Test func theDetailIsReadAgainWhenARunLandsNotOnEveryPoll() throws {
        func netflix(_ name: String) throws -> ConnectionCard {
            let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/\(name).json"))
            return try #require(page.cards.first { $0.id == "netflix" })
        }
        let running = try netflix("syncing")
        let waiting = try netflix("first-sync")
        let landed = try netflix("linked")
        let signedOut = try netflix("signed-out")
        let gone = try netflix("none")
        #expect(running.detailVersion == waiting.detailVersion)
        #expect(Set([waiting, landed, signedOut, gone].map(\.detailVersion)).count == 4)
    }

    // MARK: Review

    private static func review() throws -> ConnectionReview {
        let detail = try decoder.decode(ConnectionDetail.self, from: Contract.data("app/connection-detail/review.json"))
        return try #require(detail.review)
    }

    @Test func everyReviewAnswerDecodes() throws {
        for file in try Contract.files("app", "connection-review") {
            #expect(throws: Never.self, "\(file.lastPathComponent)") { try Self.decoder.decode(ConnectionReview.Page.self, from: Data(contentsOf: file)) }
        }
        for file in try Contract.files("app", "connection-review-resolve") {
            #expect(throws: Never.self, "\(file.lastPathComponent)") { try Self.decoder.decode(ReviewResolved.self, from: Data(contentsOf: file)) }
        }
        for file in try Contract.files("app", "connection-review-dismiss") {
            #expect(throws: Never.self, "\(file.lastPathComponent)") { try Self.decoder.decode(ReviewDismissed.self, from: Data(contentsOf: file)) }
        }
        for file in try Contract.files("app", "connection-review-dismiss-all") {
            #expect(throws: Never.self, "\(file.lastPathComponent)") { try Self.decoder.decode(ReviewDismissedAll.self, from: Data(contentsOf: file)) }
        }
    }

    @Test func theReviewReadsItsCountsAndAsks() throws {
        let review = try Self.review()
        #expect(review.countLine == "60 entries the sync couldn\u{2019}t settle · fix them here, or skip")
        #expect(review.loaded == 6)
        #expect(review.hasMore)
        let ambiguous = try #require(review.groups.first { $0.id == .ambiguous }?.items.first)
        #expect(review.itemCount(ambiguous) == "2 entries")
        guard case let .series(_, candidates) = ambiguous.ask else { Issue.record("not a series pick"); return }
        #expect(candidates.map(\.toast) == ["Top Boy (2019)", "Top Boy (2011)"])
        let looks = try #require(review.groups.first { $0.id == .looksWatched }?.items.first)
        guard case .mark(_, _, _, .episode) = looks.ask else { Issue.record("not a mark"); return }
    }

    /// A fix's answer: the picked entry closes, the other is asked again
    /// in Not found; the item they sat in leaves, the new one goes last
    @Test func aPartialFixClosesOneAndAsksTheOtherAgain() throws {
        let resolved = try Self.decoder.decode(ReviewResolved.self, from: Contract.data("app/connection-review-resolve/partial.json"))
        let review = try Self.review().settling(closed: resolved.closed, open: resolved.open)
        #expect(review.groups.first { $0.id == .ambiguous }?.items.isEmpty == true)
        #expect(review.groups.first { $0.id == .notFound }?.items.map(\.key) == ["sn:kingdom of dreams", "en:8104", "en:8103"])
        #expect(review.count == 59)
        #expect(review.loaded == 5)
    }

    /// Closed at the tap, then the server's answer: counted off once
    @Test func aSkipClosedAtTheTapIsCountedOffOnce() throws {
        let skipped = try Self.decoder.decode(ReviewDismissed.self, from: Contract.data("app/connection-review-dismiss/skipped.json"))
        let review = try Self.review()
        let item = try #require(review.groups.first { $0.id == .notFound }?.items.first)
        let settled = review.closing(item).settling(closed: skipped.closed)
        #expect(settled.count == 58)
        #expect(settled.groups.first { $0.id == .notFound }?.items.map(\.key) == ["en:8104"])
    }

    /// A page holding what's listed already merges in place: nothing doubles
    @Test func aPageOfItemsAlreadyListedChangesNothing() throws {
        let page = try Self.decoder.decode(ConnectionReview.Page.self, from: Contract.data("app/connection-review/page.json"))
        let review = try Self.review()
        let merged = review.adding(page)
        #expect(merged.groups == review.groups)
        #expect(merged.nextCursor == page.nextCursor)
    }

    /// Which series? by most entries first, ties in order; an `sn:` item
    /// titled by its query with more than one entry, by its row with one
    @Test func whichSeriesSortsByEntriesAndASeriesNotFoundIsTitledByItsCount() throws {
        let review = try Self.review()
        let ambiguous = try #require(review.groups.first { $0.id == .ambiguous })
        let entry = try #require(ambiguous.items.first?.entries.first)
        let first = try #require(ambiguous.items.first)
        let one = ConnectionReview.Item(ask: first.ask, entries: [entry], key: "amb:one", query: "One", title: "One", why: first.why)
        let three = ConnectionReview.Item(ask: one.ask, entries: [entry, entry, entry].enumerated().map { index, e in
            ConnectionReview.Entry(key: "t\(index)", row: e.row, watchedAt: e.watchedAt)
        }, key: "amb:three", query: "Three", title: "Three", why: one.why)
        var incoming = review.groups
        incoming = incoming.map { group in
            var group = group
            group.items = group.id == .ambiguous ? [one, three] : []
            return group
        }
        let merged = ReviewMerge.merge(review.groups, incoming: incoming)
        // Top Boy gave its first entry to One (asked again): both hold one,
        // so Top Boy, held first, stays before One
        #expect(merged.first { $0.id == .ambiguous }?.items.map(\.key) == ["amb:three", "amb:top boy", "amb:one"])

        let notFound = try #require(review.groups.first { $0.id == .notFound })
        let series = try #require(notFound.items.first { $0.key.hasPrefix("sn:") })
        let left = ReviewMerge.merge(review.groups, incoming: [], closed: [series.entries[1].key])
        let titled = try #require(left.first { $0.id == .notFound }?.items.first { $0.key == series.key })
        #expect(titled.title == series.entries[0].row.title)
    }
}
