import Foundation
import Testing
@testable import Core

/// The skeletons' answers (`Placeholders`) are kept by hand and first read in
/// the app: here they decode whole and keep the page's shape.
struct SkeletonTests {
    @Test func homeAndSeriesPlaceholdersDecode() {
        #expect(Home.placeholder.sections.first?.kind == .spotlight)
        #expect(Series.placeholder.seasons.isEmpty)
        #expect(!Series.placeholder.description.isEmpty)
    }

    @Test func theProfilePlaceholdersDecode() throws {
        for owner in [true, false] {
            #expect(ProfileOverview.placeholder(owner: owner).identity.isOwner == owner)
            #expect(!ProfileLibrary.placeholder(owner: owner).items.isEmpty)
            #expect(ProfileCircle.placeholder(owner: owner).isOwner == owner)
        }
        #expect(!ProfileHistory.placeholder.months.isEmpty)
        #expect(ProfileStats.placeholder.glance != nil)
        // The calendar's month is today's, with today's tickets.
        let today = try #require(Calendar(identifier: .gregorian).date(from: DateComponents(year: 2027, month: 2, day: 9)))
        let calendar = ProfileCalendar.placeholder(today: today)
        #expect(calendar.today == "2027-02-09")
        #expect(calendar.months.map(\.key) == ["2027-02", "2027-03"])
        #expect(calendar.days.map(\.date) == ["2027-02-09"])
    }

    /// Discover's loading pages keep the loaded ones' shape: the hub's eight
    /// sections in the web's order with the answer's tiles, and each kind's
    /// landing as the server builds it.
    @Test func theDiscoverPlaceholdersDecode() throws {
        let hub = Discover.placeholder
        let answer = try JSONDecoder().decode(Discover.self, from: Contract.data("app/discover/signed-out.json"))
        #expect(hub.sections.map(\.kind) == [.duration, .favourites, .goDeeper, .decade, .where, .network, .theme, .genre])
        #expect(hub.sections.map(\.tiles.count) == answer.sections.map(\.tiles.count))
        #expect(hub.sections.map(\.title) == answer.sections.map(\.title))
        for kind in LandingKind.allCases where kind != .unknown {
            let landing = Landing.placeholder(kind)
            let loaded = try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/\(kind.rawValue).json"))
            #expect(landing.kind == kind)
            #expect(landing.sections.map(\.kind) == loaded.sections.map(\.kind), "\(kind)")
            #expect(landing.hero.chips.count == loaded.hero.chips.count, "\(kind)")
            #expect((landing.hero.spotlight == nil) == (loaded.hero.spotlight == nil), "\(kind)")
            #expect((landing.hero.scripts == nil) == (loaded.hero.scripts == nil), "\(kind)")
            // Colourless while it loads: no ground, nothing drawn on it.
            #expect(landing.ground.isEmpty && landing.glow == nil && landing.wash == nil && landing.dotMap == nil)
            #expect(LandingIndex.placeholder(kind).kind == kind)
        }
    }

    @Test func theEpisodePlaceholderDecodes() {
        #expect(Episode.placeholder.credits.contains { $0.role == "Guest starring" })
        #expect(!Episode.placeholder.title.isEmpty)
    }

    /// Decoding skips what it can't read (`Lossy`, `section`), so a key a
    /// model asks for and a skeleton lacks leaves an empty place, not an
    /// error. Every list item and
    /// every blank word of the JSON is in what it decodes to.
    @Test func noSkeletonLosesAPart() throws {
        typealias Profile = ProfilePlaceholders
        let landings: [Landing] = Placeholders.decode(Placeholders.landings)
        let skeletons: [(name: String, json: String, decoded: Any)] = [
            ("home", Placeholders.home, Home.placeholder),
            ("home, yours", Placeholders.homeMe, HomeMe.placeholderFull),
            ("series", Placeholders.series, Series.placeholder),
            ("discover", Placeholders.discover, Discover.placeholder),
            ("landings", Placeholders.landings, landings),
            ("landing index", Placeholders.landingIndex, LandingIndex.placeholder(.genre)),
            ("episode", Episode.placeholderJSON, Episode.placeholder),
            ("overview, owner", Profile.Answer.overviewOwner, Profile.overviewOwner),
            ("overview, visitor", Profile.Answer.overviewVisitor, Profile.overviewVisitor),
            ("library, owner", Profile.Answer.libraryOwner, Profile.libraryOwner),
            ("library, visitor", Profile.Answer.libraryVisitor, Profile.libraryVisitor),
            ("circle, owner", Profile.Answer.circleOwner, Profile.circleOwner),
            ("circle, visitor", Profile.Answer.circleVisitor, Profile.circleVisitor),
            ("history", Profile.Answer.history, ProfileHistory.placeholder),
            ("stats", Profile.Answer.stats, ProfileStats.placeholder),
            ("calendar", Profile.Answer.calendar, ProfileCalendar.placeholder()),
        ]
        for skeleton in skeletons {
            let written = Parts(json: try JSONSerialization.jsonObject(with: Data(skeleton.json.utf8)))
            let read = Parts(decoded: skeleton.decoded)
            // A fact without linked parts reads as one plain part.
            let derived = (skeleton.decoded as? Series)?.information.count ?? 0
            func check() {
                #expect(read.items == written.items + derived, "\(skeleton.name): its lists lost or gained items")
                #expect(written.words.subtracting(read.words) == [], "\(skeleton.name): words that no longer decode")
            }
            if skeleton.json == Placeholders.homeMe {
                withKnownIssue("Finish setting up has no `services`, so its skeleton isn't drawn") { check() }
            } else {
                check()
            }
        }
    }

    /// Connected apps' are put together from strings: each number of passes,
    /// and an opened card's from what every card in the contract tells.
    @MainActor @Test func connectedAppsSkeletonsDecode() throws {
        for passes in 0...8 {
            let page = ConnectedApps.placeholder(passes: passes)
            #expect(page.cards.count == max(7, passes))
            #expect(page.wallet.order.count == passes)
        }
        for file in try Contract.files("app", "connections") {
            for card in try JSONDecoder().decode(ConnectedApps.self, from: Data(contentsOf: file)).cards {
                let detail = ConnectionDetail.placeholder(of: card)
                #expect(detail.review?.count == (card.review > 0 ? card.review : nil))
                #expect((detail.notThisShow == nil) == (card.notThisShow == 0))
            }
        }
        #expect(ConnectionDetail.Activity.placeholder(week: nil).marks.count == 5)
    }

    /// How many list items an answer has, and its blank words.
    private struct Parts {
        var items = 0
        var words: Set<String> = []

        init(json: Any) {
            switch json {
            case let word as String: add(word)
            case let list as [Any]:
                items = list.count
                list.forEach { add(Parts(json: $0)) }
            case let object as [String: Any]: object.values.forEach { add(Parts(json: $0)) }
            default: break
            }
        }

        init(decoded: Any) {
            if let word = decoded as? String {
                add(word)
                return
            }
            let mirror = Mirror(reflecting: decoded)
            if mirror.displayStyle == .collection { items = mirror.children.count }
            mirror.children.forEach { add(Parts(decoded: $0.value)) }
        }

        private mutating func add(_ word: String) {
            if word.contains("Plac") { words.insert(word) }
        }

        private mutating func add(_ part: Parts) {
            items += part.items
            words.formUnion(part.words)
        }
    }
}
