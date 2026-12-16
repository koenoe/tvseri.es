import Core
import Foundation
import Testing

/// The ✓ on a welcome grid, its button's count and the server's setup parts
/// come from one rule, by shelf (`WelcomeStanding`), and a picked tile's
/// words from `WelcomeTileWords`: the web's functions replayed from the
/// cases they wrote (`contract/rules/welcome-standing`).
@MainActor
struct WelcomeStandingTests {
    private struct Rule<Case: Decodable>: Decodable {
        let cases: [Case]
    }

    private struct StandingCase: Decodable {
        let expected: String
        let kind: String?
        let step: String
    }

    private struct WordsCase: Decodable {
        let expected: String?
        let kind: String?
        let markedOnWatched: Bool
        let step: String
    }

    private static func state(_ kind: String?) throws -> WelcomeState? {
        try kind.map { WelcomeState(kind: try #require(WelcomeState.Kind(rawValue: $0)), label: $0) }
    }

    @Test func standingMatchesTheWeb() throws {
        let rule = try JSONDecoder().decode(
            Rule<StandingCase>.self,
            from: Contract.data("rules/welcome-standing/welcomeStanding.json")
        )
        #expect(!rule.cases.isEmpty)
        for c in rule.cases {
            let step = try #require(SetupPart(rawValue: c.step))
            let standing = WelcomeStanding(try Self.state(c.kind), on: step)
            #expect(standing.rawValue == c.expected, "\(c.step), \(c.kind ?? "nil")")
        }
    }

    @Test func tileWordsMatchTheWeb() throws {
        let rule = try JSONDecoder().decode(
            Rule<WordsCase>.self,
            from: Contract.data("rules/welcome-standing/welcomeTileWords.json")
        )
        #expect(!rule.cases.isEmpty)
        for c in rule.cases {
            let step = try #require(SetupPart(rawValue: c.step))
            let words = WelcomeTileWords(try Self.state(c.kind), on: step, markedOnWatched: c.markedOnWatched)
            #expect(words?.rawValue == c.expected, "\(c.step), \(c.kind ?? "nil"), \(c.markedOnWatched)")
        }
    }

    /// Up to S02E03 and a finished series: one ✓ on Watching and
    /// "Continue with 1"; the finished one is Watched's.
    @Test func watchingCountsOnlyWhatItTicks() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/watching.json"))
        let session = WelcomeSession()
        session.receive(page, list: .watching, page: 1)
        let ids = page.items.prefix(2).map(\.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Up to S02E03"), to: ids[0], in: .watching)
        session.apply(WelcomeState(kind: .finished, label: "Seen it all"), to: ids[1], in: .watched)

        #expect(session.standing(ids[0], on: .watching) == .ticked)
        #expect(session.standing(ids[1], on: .watching) == .held)
        #expect(session.count(.watching) == 1)
        #expect(session.standing(ids[1], on: .watched) == .ticked)
        #expect(session.count(.watched) == 1)
    }

    /// Owner decision 16 Dec: a season stop picked on Watched lands In
    /// progress, so it counts on Watching, and Watched keeps it in its grid
    /// with the server's words: "Up to S2 · Watching".
    @Test func aSeasonStopPickedOnWatchedCountsOnWatching() throws {
        let welcome = try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/top-rated.json"))
        let session = WelcomeSession()
        session.receive(page, list: .topRated, page: 1)
        let id = try #require(page.items.first?.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Up to S2"), to: id, in: .watched)

        #expect(session.standing(id, on: .watching) == .ticked)
        #expect(session.standing(id, on: .watched) == .held)
        #expect(session.count(.watching) == 1)
        #expect(session.count(.watched) == 0)
        let words = try #require(session.words(id, on: .watched))
        #expect(welcome.words(words, label: "Up to S2") == "Up to S2 · Watching")
        #expect(session.suggestions(page.items, for: .watched).contains { $0.seriesId == id })
    }

    /// "Seen it all" on a series still running lands on Up to date: it
    /// counts on Watched only, wherever it was picked or an earlier run left
    /// it.
    @Test func upToDateCountsOnWatchedOnly() throws {
        let tiles = [
            WelcomeTile(seriesId: 1, slug: "a", state: WelcomeState(kind: .upToDate, label: "Up to date"), title: "A"),
            WelcomeTile(seriesId: 2, slug: "b", state: WelcomeState(kind: .finished, label: "Seen it all"), title: "B"),
        ]
        let session = WelcomeSession()
        session.receive(WelcomeSuggestions(items: tiles, nextPage: nil, top: nil), list: .watching, page: 1)

        #expect(session.standing(1, on: .watching) == .held)
        #expect(session.standing(1, on: .watched) == .ticked)
        #expect(session.words(1, on: .watching) == .onWatched)
        #expect(session.count(.watching) == 0)
        #expect(session.count(.watched) == 2)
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
                let state = session.state(id)
                let onBoth = [SetupPart.watching, .watched].map { session.standing(id, on: $0) }
                #expect(onBoth.count { $0 == .ticked } == (state == nil ? 0 : 1))
                #expect(onBoth.count { $0 == .held } == (state == nil ? 0 : 1))
                if let state {
                    #expect(session.standing(id, on: state.kind.part) == .ticked)
                }
            }
        }
    }

    /// An answer without the server's words for a tile doesn't decode:
    /// the app and the App API change together.
    @Test func theTileWordsAreRequired() throws {
        for (section, key) in [("watching", "onWatched"), ("watched", "countsOnWatching")] {
            var json = try #require(JSONSerialization.jsonObject(with: Contract.data("app/welcome/new-member.json")) as? [String: Any])
            var words = try #require(json[section] as? [String: Any])
            #expect(words[key] is String)
            words[key] = nil
            json[section] = words
            let data = try JSONSerialization.data(withJSONObject: json)
            #expect(throws: DecodingError.self, "\(section).\(key)") {
                try JSONDecoder().decode(Welcome.self, from: data)
            }
        }
    }
}
