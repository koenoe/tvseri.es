import Core
import Foundation
import Testing

/// The words a series page and Home's What's on link to Discover's
/// landings, as the web links them. Decoded lossily: a target this build
/// can't read or open leaves plain words, and a bad link never fails the
/// page.
struct LandingLinkContractTests {
    private func fixture(_ path: String) throws -> [String: Any] {
        try #require(JSONSerialization.jsonObject(with: Contract.data(path)) as? [String: Any])
    }

    private func decode<T: Decodable>(_ type: T.Type, _ object: [String: Any]) throws -> T {
        try JSONDecoder().decode(type, from: JSONSerialization.data(withJSONObject: object))
    }

    private func theBear() throws -> Series {
        try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
    }

    @Test func theHerosGenresEachOpenTheirGenre() throws {
        let series = try theBear()
        #expect(series.genres == [
            LandingLink(text: "Drama", target: LandingTarget(kind: .genre, slug: "drama")),
            LandingLink(text: "Comedy", target: LandingTarget(kind: .genre, slug: "comedy")),
        ])
    }

    @Test func aKeywordOfAThemesSetOpensTheThemeAndTheRestArePlainChips() throws {
        let series = try theBear()
        #expect(series.keywords.contains(LandingLink(text: "workplace", target: LandingTarget(kind: .theme, slug: "workplace-comedies"))))
        #expect(series.keywords.contains(LandingLink(text: "restaurant", target: nil)))
    }

    @Test func informationLinksTheCountryEachLanguageAndTheNetwork() throws {
        let series = try theBear()
        func parts(_ label: String) -> [LandingLink]? {
            series.information.first { $0.label == label }?.parts
        }
        #expect(parts("Country of origin") == [LandingLink(text: "United States", target: LandingTarget(kind: .country, slug: "us"))])
        #expect(parts("Spoken languages") == [LandingLink(text: "English", target: LandingTarget(kind: .language, slug: "en"))])
        #expect(parts("Network") == [LandingLink(text: "Hulu", target: LandingTarget(kind: .network, slug: "hulu"))])
        #expect(parts("Status") == [LandingLink(text: "Ended", target: nil)])
    }

    @Test func aLaterServersKindIsPlainWordsNotAFailedPage() throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app-future/series/new-parts.json"))
        #expect(series.genres == [
            LandingLink(text: "Drama", target: LandingTarget(kind: .genre, slug: "drama")),
            LandingLink(text: "Comedy", target: nil),
        ])
        #expect(series.keywords.last == LandingLink(text: "group therapy", target: nil))
        let languages = series.information.first { $0.label == "Spoken languages" }?.parts
        #expect(languages?.last == LandingLink(text: "British English", target: nil))
    }

    @Test func aBadTargetDropsTheLinkNeverThePage() throws {
        var answer = try fixture("app/series/the-bear.json")
        answer["genres"] = [
            ["text": "Drama", "target": 5],
            ["text": "Comedy", "target": ["kind": "genre"]],
            ["target": ["kind": "genre", "slug": "crime"]],
            "Thriller",
        ]
        answer["keywords"] = [
            ["text": "workplace", "target": "theme/workplace"],
            ["text": "chef", "target": ["kind": "theme", "slug": ""]],
            42,
        ]
        var information = try #require(answer["information"] as? [[String: Any]])
        information[0]["parts"] = "not a list"
        answer["information"] = information

        let series = try decode(Series.self, answer)

        #expect(series.genres == [
            LandingLink(text: "Drama", target: nil),
            LandingLink(text: "Comedy", target: nil),
            LandingLink(text: "Thriller", target: nil),
        ])
        #expect(series.keywords == [
            LandingLink(text: "workplace", target: nil),
            LandingLink(text: "chef", target: nil),
        ])
        #expect(series.information[0].parts == [LandingLink(text: "The Bear", target: nil)])
    }

    @Test func anAnswerFromBeforeTheLinksKeepsItsWords() throws {
        var answer = try fixture("app/series/the-bear.json")
        answer["genres"] = nil
        answer["keywords"] = ["restaurant", "chef"]
        var information = try #require(answer["information"] as? [[String: Any]])
        for index in information.indices { information[index]["parts"] = nil }
        answer["information"] = information

        let series = try decode(Series.self, answer)

        #expect(series.genres.isEmpty)
        #expect(series.keywords == [LandingLink(text: "restaurant", target: nil), LandingLink(text: "chef", target: nil)])
        #expect(series.information.first?.parts == [LandingLink(text: "The Bear", target: nil)])
    }

    @Test func whatsOnsAllOnOpensTheNetwork() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/toy-whats-on.json"))
        let channels = try #require(home.sections.first { $0.kind == .toy }?.toy?.whatsOn?.channels)
        let all = try #require(channels.compactMap(\.all).first)
        #expect(all.text.hasPrefix("All on "))
        #expect(all.target?.kind == .network)
    }

    @Test func aChannelWithABadAllKeepsTheChannel() throws {
        var answer = try fixture("app/home/toy-whats-on.json")
        var sections = try #require(answer["sections"] as? [[String: Any]])
        let index = try #require(sections.firstIndex { $0["kind"] as? String == "toy" })
        var toy = try #require(sections[index]["toy"] as? [String: Any])
        var whatsOn = try #require(toy["whatsOn"] as? [String: Any])
        var channels = try #require(whatsOn["channels"] as? [[String: Any]])
        channels[0]["all"] = ["text": 3]
        channels[1]["all"] = ["text": "All on Mood TV", "target": ["kind": "mood", "slug": "tv"]]
        whatsOn["channels"] = channels
        toy["whatsOn"] = whatsOn
        sections[index]["toy"] = toy
        answer["sections"] = sections

        let home = try decode(Home.self, answer)
        let decoded = try #require(home.sections.first { $0.kind == .toy }?.toy?.whatsOn?.channels)

        #expect(decoded.count == channels.count)
        #expect(decoded[0].all == nil)
        #expect(decoded[1].all == nil)
    }
}
