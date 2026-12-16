import Core
import Foundation
import Testing

/// The ✓ on a welcome grid and its button's count come from one rule
/// (`WelcomeStanding`), the web's `welcomeStanding` replayed from the
/// cases its own function wrote (`contract/rules/welcome-standing`).
/// Guards the owner's QA: two ✓ on Watching, "Continue with 1".
@MainActor
struct WelcomeStandingTests {
    private struct Rule: Decodable {
        let cases: [Case]
    }

    private struct Case: Decodable {
        let expected: String
        let kind: String?
        let markedOnWatched: Bool
        let step: String
    }

    @Test func standingMatchesTheWeb() throws {
        let rule = try JSONDecoder().decode(Rule.self, from: Contract.data("rules/welcome-standing/welcomeStanding.json"))
        #expect(!rule.cases.isEmpty)
        for c in rule.cases {
            let step = try #require(SetupPart(rawValue: c.step))
            let state = try c.kind.map { WelcomeState(kind: try #require(WelcomeState.Kind(rawValue: $0)), label: $0) }
            let standing = WelcomeStanding(state, on: step, markedOnWatched: c.markedOnWatched)
            #expect(standing.rawValue == c.expected, "\(c.step), \(c.kind ?? "nil"), \(c.markedOnWatched)")
        }
    }

    /// Up to S02E03 and a finished series, both answered on Watching: one
    /// ✓ there and "Continue with 1"; the finished one is Watched's.
    @Test func watchingCountsOnlyWhatItTicks() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/watching.json"))
        let session = WelcomeSession()
        session.receive(page, list: .watching, page: 1)
        let ids = page.items.prefix(2).map(\.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Up to S02E03"), to: ids[0], in: .watching)
        session.apply(WelcomeState(kind: .finished, label: "Seen it all"), to: ids[1], in: .watching)

        #expect(session.standing(ids[0], on: .watching) == .ticked)
        #expect(session.standing(ids[1], on: .watching) == .held)
        #expect(session.count(.watching) == 1)
        #expect(session.standing(ids[1], on: .watched) == .ticked)
        #expect(session.count(.watched) == 1)
    }

    /// A season stop made on Watched, then Back: held on Watching, never ticked.
    @Test func aSeasonStopMadeOnWatchedIsHeldOnWatching() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/top-rated.json"))
        let session = WelcomeSession()
        session.receive(page, list: .topRated, page: 1)
        let id = try #require(page.items.first?.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Up to S2"), to: id, in: .watched)

        #expect(session.standing(id, on: .watching) == .held)
        #expect(session.count(.watching) == 0)
        #expect(session.count(.watched) == 1)
    }

    /// A state an earlier run left (the page brings it): up to date stays
    /// Watching's, as on the web; finished is Watched's.
    @Test func earlierStatesStandAsOnTheWeb() throws {
        let tiles = [
            WelcomeTile(seriesId: 1, slug: "a", state: WelcomeState(kind: .upToDate, label: "Up to date"), title: "A"),
            WelcomeTile(seriesId: 2, slug: "b", state: WelcomeState(kind: .finished, label: "Seen it all"), title: "B"),
        ]
        let session = WelcomeSession()
        session.receive(WelcomeSuggestions(items: tiles, nextPage: nil, top: nil), list: .watching, page: 1)

        #expect(session.standing(1, on: .watching) == .ticked)
        #expect(session.standing(1, on: .watched) == .held)
        #expect(session.standing(2, on: .watching) == .held)
        #expect(session.standing(2, on: .watched) == .ticked)
        #expect(session.count(.watching) == 1)
        #expect(session.count(.watched) == 1)
    }

    /// Whatever the answers and wherever they were made, each step counts
    /// exactly what it ticks, and every pick is ticked on one step only.
    @Test func everyPickIsTickedAndCountedOnExactlyOneStep() {
        var rng = SeededGenerator(seed: 0x57A4_D146)
        let kinds: [WelcomeState.Kind] = [.watching, .watchlist, .upToDate, .finished]
        for _ in 0..<500 {
            let ids = Array(1...12)
            let session = WelcomeSession()
            session.receive(
                WelcomeSuggestions(items: ids.map { WelcomeTile(seriesId: $0, slug: "s\($0)", title: "S\($0)") }, nextPage: nil, top: nil),
                list: .watching,
                page: 1
            )
            for _ in 0..<Int.random(in: 0...30, using: &rng) {
                let id = rng.pick(ids)
                let state = Bool.random(using: &rng) ? nil : WelcomeState(kind: rng.pick(kinds), label: "x")
                session.apply(state, to: id, in: rng.pick([SetupPart.watching, .watched]))
            }
            let ticked = { (part: SetupPart) in ids.count { session.standing($0, on: part) == .ticked } }
            #expect(session.count(.watching) == ticked(.watching))
            #expect(session.count(.watched) == ticked(.watched))
            for id in ids {
                let picked = session.state(id) != nil
                let onBoth = [SetupPart.watching, .watched].map { session.standing(id, on: $0) }
                #expect(onBoth.count { $0 == .ticked } == (picked ? 1 : 0))
                #expect(onBoth.count { $0 == .held } == (picked ? 1 : 0))
                if session.state(id)?.kind == .finished {
                    #expect(onBoth[0] == .held)
                }
            }
        }
    }

    /// An answer the server left without the held words (a build ahead of
    /// its server) shows the state's own words.
    @Test func heldWordsFallBackToTheLabelWithoutTheServersWords() throws {
        var json = try #require(JSONSerialization.jsonObject(with: Contract.data("app/welcome/new-member.json")) as? [String: Any])
        var watching = try #require(json["watching"] as? [String: Any])
        #expect(watching["onWatched"] as? String == "Watched · {label}")
        watching["onWatched"] = nil
        json["watching"] = watching
        let welcome = try JSONDecoder().decode(Welcome.self, from: JSONSerialization.data(withJSONObject: json))
        #expect(Welcome.fill(welcome.watching.onWatched, ["label": "Seen it all"]) == "Seen it all")
    }
}
