import Core
import CoreGraphics
import Foundation
import Testing
@testable import tvseries

/// The Duo's poses from the window's size: the three the boards draw, and the
/// closed display on its side, which takes the landscape (wide) layout.
@MainActor
struct PoseTests {
    @Test(arguments: [
        (CGSize(width: 466, height: 678), Pose.closed),
        (CGSize(width: 669, height: 951), Pose.tall),
        (CGSize(width: 951, height: 669), Pose.wide),
        (CGSize(width: 678, height: 466), Pose.wide),
    ])
    func aWindowsSizeGivesItsPose(_ size: CGSize, _ pose: Pose) {
        #expect(Pose(size) == pose)
    }

    /// The tab bar floats at the window's foot held tall and on an upright
    /// iPhone other than the Duo (a top inset); the Duo closed and open wide
    /// keep it in the vertical bar, so the series hero still hangs from the
    /// screen's foot there.
    @Test(arguments: [
        (Pose.closed, 0.0, false),
        (.wide, 0.0, false),
        (.tall, 32.0, true),
        (.closed, 62.0, true),
    ])
    func theTabBarIsAtTheFootOnlyWhereItFloatsThere(_ pose: Pose, _ safeTop: Double, _ atFoot: Bool) {
        #expect(pose.tabBarAtFoot(windowSafeTop: safeTop) == atFoot)
    }

    /// A 16:9 row card (More {genre}) is the web's backdrop tile at the
    /// Duo's widths (`row-tiles-backdrop`): 1 + 0.25 peek closed, 2 + 0.25
    /// held tall, 2 + 0.27 open wide.
    @Test(arguments: [(Pose.closed, 337.6), (.tall, 272.4), (.wide, 390.7)])
    func aBackdropCardIsTheWebsRowTile(_ pose: Pose, _ width: Double) {
        #expect(abs(pose.backdropWidth - width) < 0.1, "\(pose): \(pose.backdropWidth)")
    }
}

/// The loading states' placeholder answers decode (they're force-decoded at
/// first use) and keep the page's shape.
@MainActor
struct PlaceholderTests {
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
        let answer = try JSONDecoder().decode(Discover.self, from: Data(DemoDiscoverData.hub.utf8))
        #expect(hub.sections.map(\.kind) == [.duration, .favourites, .goDeeper, .decade, .where, .network, .theme, .genre])
        #expect(hub.sections.map(\.tiles.count) == answer.sections.map(\.tiles.count))
        #expect(hub.sections.map(\.title) == answer.sections.map(\.title))
        for kind in LandingKind.allCases where kind != .unknown {
            let landing = Landing.placeholder(kind)
            let loaded = try JSONDecoder().decode(Landing.self, from: Data(try #require(DemoDiscoverData.landing(kind.rawValue)).utf8))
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
}
