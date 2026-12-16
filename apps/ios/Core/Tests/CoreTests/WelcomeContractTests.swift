import Core
import Foundation
import Testing

/// The welcome's answers decode from today's server and a later one: a step,
/// a list or a tile state this build doesn't know is left out, never the
/// whole answer.
struct WelcomeContractTests {
    private static let decoder = JSONDecoder()

    @Test(arguments: ["app", "app-future"])
    func everyWelcomeAnswerDecodes(_ generation: String) throws {
        let endpoints: [(String, (Data) throws -> Void)] = [
            ("welcome", { _ = try Self.decoder.decode(Welcome.self, from: $0) }),
            ("welcome-suggestions", { _ = try Self.decoder.decode(WelcomeSuggestions.self, from: $0) }),
            ("welcome-states", { _ = try Self.decoder.decode(WelcomeStates.self, from: $0) }),
            ("welcome-stamped", { _ = try Self.decoder.decode(WelcomeStamped.self, from: $0) }),
            ("me", { _ = try Self.decoder.decode(Me.self, from: $0) }),
            ("home-me", { _ = try Self.decoder.decode(HomeMe.self, from: $0) }),
            ("profile-overview", { _ = try Self.decoder.decode(ProfileOverview.self, from: $0) }),
        ]
        for (endpoint, decode) in endpoints {
            let files = try Contract.files(generation, endpoint)
            #expect(!files.isEmpty, "\(generation)/\(endpoint)")
            for file in files {
                #expect(throws: Never.self, "\(generation)/\(endpoint)/\(file.lastPathComponent)") {
                    try decode(Data(contentsOf: file))
                }
            }
        }
    }

    @Test func aNewMembersWelcomeReadsEveryStepsWords() throws {
        let welcome = try Self.decoder.decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))

        #expect(welcome.steps == [.services, .watching, .watched, .username, .history])
        #expect(welcome.actions.continueWith == "Continue with {n}")
        #expect(welcome.top?.title == "Pluribus")
        #expect(welcome.top?.label == "Today’s top series")
        #expect(welcome.username.current == "nina")
        #expect(welcome.username.alternatives == ["calm-otter-412", "brave-heron-118", "quiet-wren-903"])
        #expect(welcome.watched.tabs.map(\.list) == [.topRated, .trending])
        #expect(welcome.watched.onWatching == "Watching · {label}")
        #expect(welcome.watching.answers.upTo == "I’m up to…")
        #expect(welcome.history.link.path == "/settings/connected-apps")
        let setup = try #require(welcome.setup)
        #expect(setup.next == .services)
        #expect(setup.bars.map(\.part) == [.services, .watching, .watched, .username, .history])
        #expect(setup.empty.thisWeek.part == .watching)
    }

    @Test func aStepALaterServerAddsIsLeftOut() throws {
        let welcome = try Self.decoder.decode(Welcome.self, from: Contract.data("app-future/welcome/new-step.json"))

        #expect(welcome.steps == [.services, .watching, .watched, .username, .history])
    }

    @Test func aTileStateALaterServerAddsKeepsItsWords() throws {
        let page = try Self.decoder.decode(WelcomeSuggestions.self, from: Contract.data("app-future/welcome-suggestions/new-fields.json"))

        let first = try #require(page.items.first)
        #expect(first.state == WelcomeState(kind: .unknown, label: "Rewatching"))
        #expect(first.state?.isSeen == false)
    }

    @Test func theWatchingListsFirstPageCarriesTodaysTop() throws {
        let page = try Self.decoder.decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/watching.json"))

        #expect(page.items.count == 12)
        #expect(page.nextPage == 2)
        #expect(page.top != nil)
    }

    @Test func statesComeBackInTheAskedOrder() throws {
        let answer = try Self.decoder.decode(WelcomeStates.self, from: Contract.data("app/welcome-states/member.json"))

        #expect(answer.states.map(\.seriesId) == [136_315, 1399])
        #expect(answer.states.first?.state == WelcomeState(kind: .watching, label: "Up to S03E04"))
        #expect(answer.states.last?.state == nil)
    }

    @Test func theOwnersDayZeroOverviewCarriesFinishSettingUp() throws {
        let overview = try Self.decoder.decode(ProfileOverview.self, from: Contract.data("app/profile-overview/day-zero.json"))

        let setup = try #require(overview.owner?.setup)
        #expect(setup.title == "Finish setting up")
        #expect(setup.total == setup.bars.count)
    }

    /// The art draws the server's services, by its names and logos, ticking
    /// only the member's own (none before they pick).
    @Test func theServicesStepsArtNamesRealServices() throws {
        let overview = try Self.decoder.decode(ProfileOverview.self, from: Contract.data("app/profile-overview/day-zero.json"))
        let setup = try #require(overview.owner?.setup)

        #expect(setup.next == .services)
        #expect(setup.preview.services.count == 6)
        #expect(setup.preview.services.prefix(2).map(\.name) == ["Netflix", "BBC iPlayer"])
        #expect(setup.preview.services.allSatisfy { !$0.logo.isEmpty && !$0.picked })
        #expect(setup.preview.services.first?.streamingService == StreamingService(connection: "netflix", id: 8, logo: "https://assets.test/img/st_prov_netflix.png", name: "Netflix"))
    }

    /// The art's services decode strictly (no old servers to tolerate
    /// before the App Store, owner 16 Dec): none named draws no tiles; a
    /// missing or malformed list is a broken setup section (the page keeps
    /// its other sections, as any broken section).
    @Test(arguments: [[String]() as any Sendable, nil, "Netflix", [["id": "8"]] as [[String: String]]] as [(any Sendable)?])
    func thePreviewsServicesDecodeStrictly(_ services: (any Sendable)?) throws {
        var json = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-overview/day-zero.json")) as? [String: Any])
        var owner = try #require(json["owner"] as? [String: Any])
        var setup = try #require(owner["setup"] as? [String: Any])
        var preview = try #require(setup["preview"] as? [String: Any])
        preview["services"] = services
        setup["preview"] = preview
        owner["setup"] = setup
        json["owner"] = owner
        let data = try JSONSerialization.data(withJSONObject: json)

        let overview = try Self.decoder.decode(ProfileOverview.self, from: data)
        if let list = services as? [String], list.isEmpty {
            #expect(try #require(overview.owner?.setup).preview.services.isEmpty)
        } else {
            #expect(overview.owner?.setup == nil)
        }
    }

    @Test func homeMeWithoutSetupHasNone() throws {
        let me = try Self.decoder.decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))

        #expect(me.setup == nil)
    }

    @Test func aWelcomesWordsFillTheirPlaceholders() {
        #expect(Welcome.fill("Continue with {n}", ["n": "3"]) == "Continue with 3")
        #expect(Welcome.fill("No series called “{q}”", ["q": "Pluto"]) == "No series called “Pluto”")
        #expect(Welcome.fill("{n} picked", [:]) == "{n} picked")
    }
}
