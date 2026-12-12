import Core
import Foundation
import Testing

/// Home's answer decodes, and a section kind a later server adds is skipped
/// rather than failing Home.
struct HomeContractTests {
    @Test(arguments: ["app", "app-future"])
    func everyHomeAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "home")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(generation)/home/\(file.lastPathComponent)") {
                try JSONDecoder().decode(Home.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test func signedOutHomeReadsItsSectionsInTheWebsOrder() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))

        #expect(home.day == "2026-11-11")
        #expect(home.sections.map(\.kind) == [.spotlight, .topPicks, .pickOne, .hiddenGems, .feature, .newThisWeek, .premieres])
        let spotlight = try #require(home.sections.first)
        #expect(spotlight.items.count == 10)
        #expect(spotlight.items.first?.label == "#1 trending this week")
        #expect(spotlight.items.first?.color == "#212628")
        #expect(home.sections[3].subtitle == "Loved by the few who found them")
    }

    @Test func aSectionOfANewKindIsSkipped() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app-future/home/new-kinds.json"))

        #expect(home.sections.map(\.kind) == [.topPicks])
    }

    @Test func aPremieresCountdownIsWordedFromItsDay() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let premiere = try #require(home.sections.last?.items.first)
        let now = Date(timeIntervalSince1970: 1_794_398_400) // Nov 11, 2026, noon UTC

        #expect(premiere.countdown(now: now) == RelativeDate.Countdown(count: 0, unit: .today))
    }

    @Test(arguments: [
        ("feature-archive", Home.Feature.Kind.archive),
        ("feature-binge", .binge),
        ("feature-countdown", .countdown),
        ("feature-did-you-know", .didYouKnow),
        ("feature-stills", .stills),
    ])
    func eachFeatureDecodesWithItsPart(_ file: String, _ kind: Home.Feature.Kind) throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/\(file).json"))
        let feature = try #require(home.sections.first { $0.kind == .feature }?.feature)

        #expect(feature.kind == kind)
        #expect(!feature.label.isEmpty)
        switch kind {
        case .archive: #expect(feature.archive?.show.title.isEmpty == false)
        case .binge: #expect(feature.binge?.choices.isEmpty == false)
        case .countdown: #expect(feature.countdown?.items.first?.airDate.isEmpty == false)
        case .didYouKnow: #expect(feature.didYouKnow?.facts.isEmpty == false)
        case .stills: #expect(feature.stills.map { !$0.stills.isEmpty && $0.stills.count <= 12 } == true)
        case .unknown: Issue.record("no fixture of an unknown kind")
        }
    }

    @Test(arguments: [
        ("toy-connected-by", Home.Toy.Kind.connectedBy),
        ("toy-versus", .versus),
        ("toy-whats-on", .whatsOn),
        ("toy-where-set", .whereSet),
    ])
    func eachToyDecodesWithItsPart(_ file: String, _ kind: Home.Toy.Kind) throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/\(file).json"))
        let toy = try #require(home.sections.first { $0.kind == .toy }?.toy)

        #expect(toy.kind == kind)
        switch kind {
        case .connectedBy: #expect(toy.connectedBy?.paths.first?.nodes.isEmpty == false)
        case .versus: #expect(toy.versus?.pairs.first?.rows.isEmpty == false)
        case .whatsOn: #expect(toy.whatsOn?.channels.isEmpty == false)
        case .whereSet: #expect(toy.whereSet.map { $0.places.indices.contains($0.start) } == true)
        case .unknown: Issue.record("no fixture of an unknown kind")
        }
    }

    @Test func theBingeCarriesAPlanForEverySwitchWithItsWords() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/feature-binge.json"))
        let binge = try #require(home.sections.first { $0.kind == .feature }?.feature?.binge)
        let words = try #require(binge.words)

        for choice in binge.choices {
            let plans = try #require(choice.plans)
            // One plan per episodes-a-night × nights option, so every switch lands on one.
            #expect(plans.count == words.perNightOptions.count * words.nightsOptions.count)
            for perNight in words.perNightOptions.map(\.perNight) {
                for nights in words.nightsOptions.map(\.nights) {
                    #expect(plans.contains { $0.perNight == perNight && $0.nights == nights })
                }
            }
            #expect(plans.allSatisfy { $0.ladder.rows.last?.last == true })
            #expect(choice.open?.isEmpty == false)
        }
        #expect(binge.choices.first?.plans?.contains { $0.perNight == words.defaults.perNight && $0.nights == words.defaults.nights } == true)
    }

    /// Production sent a Binge runtime of 66.2 minutes on 7 Dec, and an Int
    /// field took all of Home down: a section the build can't read is now
    /// skipped, and the runtime reads as a Double.
    @Test func aSectionItCantReadIsSkippedNotFatal() throws {
        let tile = #"{"airDate":"","backdrop":"","color":"","facts":[],"id":1,"label":"","line":"","logo":"","meta":[],"poster":"","title":"A"}"#
        let json = #"""
        {"day":"2026-12-07","sections":[
        {"failed":false,"items":[\#(tile)],"kind":"top-picks","subtitle":"","title":"Top Picks"},
        {"failed":false,"items":[{"id":"not a number"}],"kind":"hidden-gems","subtitle":"","title":"Hidden gems"}
        ]}
        """#
        let home = try JSONDecoder().decode(Home.self, from: Data(json.utf8))

        #expect(home.sections.map(\.kind) == [.topPicks])
    }

    /// A feature or toy whose read failed comes as its failed state with no
    /// card in it (the web's `homeSections`): Home keeps its place and its
    /// Try again, as it does for a row, rather than leaving it out until the
    /// next read brings the whole card in.
    @Test func aFailedFeatureOrToyKeepsItsPlace() throws {
        let json = #"""
        {"day":"2026-12-07","sections":[
        {"failed":true,"feature":null,"items":[],"kind":"feature","subtitle":"","title":"Today’s feature","toy":null},
        {"failed":true,"feature":null,"items":[],"kind":"toy","subtitle":"","title":"Today’s toy","toy":null}
        ]}
        """#
        let home = try JSONDecoder().decode(Home.self, from: Data(json.utf8))

        #expect(home.sections.map(\.kind) == [.feature, .toy])
        #expect(home.sections.map(\.failed) == [true, true])
    }
}
