import Core
import Foundation
import Testing

/// The person page's answers decode from the server's own fixtures, and what
/// a later server adds (a section state, a filter, a social network, a kind
/// of work) is left out rather than failing the page.
struct PersonContractTests {
    @Test(arguments: ["person", "person-me", "person-awards", "person-self-credits"])
    func everyAnswerDecodes(_ endpoint: String) throws {
        let type: any Decodable.Type = switch endpoint {
        case "person-me": PersonMe.self
        case "person-awards": PersonAwards.self
        case "person-self-credits": PersonSelfCredits.self
        default: PersonPage.self
        }
        for generation in ["app", "app-future"] {
            let files = try Contract.files(generation, endpoint)
            #expect(!files.isEmpty)
            for file in files {
                #expect(throws: Never.self, "\(generation)/\(endpoint)/\(file.lastPathComponent)") {
                    try JSONDecoder().decode(type, from: Data(contentsOf: file))
                }
            }
        }
    }

    @Test func cranstonReadsEverySectionInTheWebsWords() throws {
        let page = try Self.page("cranston")

        #expect(page.name == "Bryan Cranston")
        #expect(page.path == "/person/17419/bryan-cranston")
        #expect(page.facts.map(\.icon) == [.calendar, .pin, .briefcase])
        #expect(page.facts.first?.text.hasPrefix("Born ") == true)
        #expect(page.lifeYears == nil)
        #expect(page.links.imdb != nil)
        #expect(page.links.socials.map(\.kind).contains(.instagram))
        #expect(page.family.spouse?.person.name == "Robin Dearden")
        #expect(page.family.awards != nil)
        #expect(page.knownFor.state == .ok)
        #expect(page.knownFor.items.first?.title == "Breaking Bad")
        #expect(page.knownFor.items.contains { $0.kind == .film })

        let chart = try #require(page.career.chart)
        #expect(page.career.state == .ok)
        #expect(page.career.all == "All 26")
        #expect(chart.key)
        #expect(chart.marker.label == "Today")
        #expect(chart.rows.allSatisfy { (1...3).contains($0.weight) && !$0.runs.isEmpty })
        #expect(chart.rows.allSatisfy { $0.runs.allSatisfy { 0...100 ~= $0.start && $0.start <= $0.end } })
        #expect(chart.upcoming.first?.when == "In development")
        #expect(chart.guest?.ticks.count == chart.guest?.count)

        #expect(page.series.filters.map(\.id) == [.all, .series, .guest, .crew])
        #expect(page.series.selfLine?.label == "As himself")
        #expect(page.series.rows(for: .series).count == page.series.filters[1].count)
        #expect(page.collaborators.people.first?.name == "Vince Gilligan")
        #expect(page.awards.cards.count == 4)
        #expect(page.awards.more == "All 87")
    }

    @Test func theNameFitIsTheServersOwn() throws {
        for fixture in ["cranston", "degus", "reddick"] {
            let page = try Self.page(fixture)
            #expect(PersonPage.nameFit(for: page.name) == page.nameFit, "\(fixture)")
        }
        // The web's own cases (nameFit.test.ts).
        #expect(PersonPage.nameFit(for: "Jon Hamm") == nil)
        #expect(PersonPage.nameFit(for: "David Attenborough") == 7.32)
        #expect(PersonPage.nameFit(for: "Anya Taylor-Joy") == nil)
    }

    @Test func degusIsTheSparsePerson() throws {
        let page = try Self.page("degus")

        #expect(page.image.isEmpty)
        #expect(page.biography.isEmpty)
        #expect(page.family.isEmpty)
        #expect(page.links.socials.isEmpty)
        #expect(page.knownFor.state == .absent)
        #expect(page.awards.state == .absent)
        #expect(page.collaborators.state == .absent)
        #expect(page.career.all == nil)
        #expect(page.series.filters.map(\.id) == [.all, .crew])
        #expect(page.series.rows.allSatisfy { $0.crewOnly && $0.episodes == nil })
    }

    @Test func wikidataDownLeavesTheFamilyLinesAndFailsAwardsAlone() throws {
        let page = try Self.page("cranston-wikidata-down")

        #expect(page.family.isEmpty)
        #expect(page.awards.state == .failed)
        #expect(page.career.state == .ok)
        #expect(page.knownFor.state == .ok)
    }

    @Test func aLaterServersAdditionsAreLeftOut() throws {
        let page = try JSONDecoder().decode(PersonPage.self, from: Contract.data("app-future/person/new-kinds.json"))

        #expect(page.career.state == .unknown)
        #expect(!page.series.filters.contains { $0.id == .unknown })
        #expect(!page.links.socials.contains { $0.kind == .unknown })
        #expect(!page.knownFor.items.contains { $0.kind == .unknown })
        #expect(page.facts.contains { $0.icon == .unknown })
    }

    @Test func aSectionThisBuildCantReadIsAFailedOne() throws {
        var json = try #require(
            JSONSerialization.jsonObject(with: Contract.data("app/person/cranston.json")) as? [String: Any]
        )
        json["knownFor"] = ["items": "not a list", "state": 7]
        let page = try JSONDecoder().decode(PersonPage.self, from: JSONSerialization.data(withJSONObject: json))

        #expect(page.knownFor.state == .failed)
        #expect(page.career.state == .ok)
    }

    @Test func theViewersPartNamesEachSeriesMark() throws {
        let me = try JSONDecoder().decode(PersonMe.self, from: Contract.data("app/person-me/cranston.json"))
        let page = try Self.page("cranston")

        #expect(me.watched?.episodes == "74 episodes")
        let breakingBad = try #require(me.credit(1396))
        #expect(breakingBad.complete)
        #expect(breakingBad.short == "Watched")
        #expect(breakingBad.fill.allSatisfy { $0.lit })
        let partial = try #require(me.credit(103768))
        #expect(partial.tally == "10 of 20")
        #expect(partial.fill.contains { !$0.lit })
        // The fill covers the chart's own runs.
        let row = try #require(page.career.chart?.rows.first { $0.id == 1396 })
        #expect(breakingBad.fill.first?.start == row.runs.first?.start)

        let none = try JSONDecoder().decode(PersonMe.self, from: Contract.data("app/person-me/degus.json"))
        #expect(none.watched == nil)
        #expect(none.credits.isEmpty)
    }

    @Test func theSheetsAnswersReadTheirWords() throws {
        let awards = try JSONDecoder().decode(PersonAwards.self, from: Contract.data("app/person-awards/cranston.json"))
        #expect(awards.title == "Bryan Cranston’s awards")
        #expect(awards.counts == "\(awards.won.count) wins, \(awards.nominated.count) nominations")

        let selfCredits = try JSONDecoder().decode(
            PersonSelfCredits.self,
            from: Contract.data("app/person-self-credits/cranston.json")
        )
        #expect(selfCredits.label == "As himself")
        #expect(selfCredits.rows.count == 46)
    }

    @Test func theScreensReadThePersonsAnswers() {
        #expect(Screen.person(17419).path == "/api/app/person/17419")
        #expect(Screen.person(17419).access == .public)
        #expect(Screen.personMe(17419).path == "/api/app/person/17419/me")
        #expect(Screen.personMe(17419).access == .member)
        #expect(Screen.personAwards(17419).path == "/api/app/person/17419/awards")
        #expect(Screen.personSelfCredits(17419).path == "/api/app/person/17419/self-credits")
    }

    private static func page(_ name: String) throws -> PersonPage {
        try JSONDecoder().decode(PersonPage.self, from: Contract.data("app/person/\(name).json"))
    }
}
