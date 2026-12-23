import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The loading page against the loaded one on the demo stack, per Duo
    /// pose: every block (`recordsSnapshotFrame`) within 2 pt in x, width
    /// and height, and in y down to the first block whose size only the
    /// answer knows, so nothing moves when the answer lands.
    @MainActor
    @Suite struct LoadingParityTests {
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

        /// Home's sections, on a first launch: later ones open on the kept
        /// answer, never on a placeholder.
        @Test(arguments: ["closed", "tall", "wide"])
        func homesSectionsLandWhereTheirGhostsWere(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            await SnapshotArtwork.home()
            let loaded = try await FrameParity.frames(of: Self.home(.signedOut, pose: pose), in: pose)
            let loading = try await FrameParity.frames(of: Self.home(.loading, pose: pose), in: pose, prefix: "placeholder-")
            let order = loaded.sorted { $0.value.minY < $1.value.minY }.map(\.key)
            let misses = FrameParity.misses(loading: loading, loaded: loaded, keys: order, y: Set(order))
            #expect(order.last == "premieres")
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// The same page to a member, their own rows still loading as a
        /// relaunch draws them (the saved hint): every row lands where
        /// its ghost was.
        @Test(arguments: ["closed", "tall", "wide"])
        func aMembersRowsLandWhereTheirGhostsWere(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            await SnapshotArtwork.home()
            let suite = "home-member-parity-\(poseName)"
            let defaults = try #require(UserDefaults(suiteName: suite))
            defaults.removePersistentDomain(forName: suite)
            func frames(hanging: Set<String>) async throws -> [String: CGRect] {
                let model = AppModel(services: DemoServices.services(.signedIn, hanging: hanging, answers: ["/api/app/home/me": DemoHomeMeData.memberWithEveryRow]), defaults: defaults)
                return try await FrameParity.frames(
                    of: HomeRoot().environment(model).environment(\.spotlightScreenHeight, pose.size.height),
                    in: pose
                )
            }
            // The first launch's answer leaves the hint the second draws by.
            let loaded = try await frames(hanging: [])
            let loading = try await frames(hanging: ["/api/app/home/me"])
            let keys = ["continue-watching", "top-picks", "pick-one", "new-this-week", "because-you-watched", "binge-wall", "premieres", "more-genre"]
            #expect(keys.allSatisfy { loaded[$0] != nil }, "drawn: \(loaded.keys.sorted())")
            #expect(keys.compactMap { loaded[$0]?.minY } == keys.compactMap { loaded[$0]?.minY }.sorted(), "out of the page's order")
            let misses = FrameParity.misses(loading: loading, loaded: loaded, keys: keys, y: Set(keys))
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// The series page's blocks, and the wall's Focus and first tile. The
        /// wall holds as many tiles as the season has open episodes, which
        /// only its answer says: the season block's height, and the y of the
        /// blocks under it, come with the answer; the lower band's height
        /// comes with the series' keywords and facts.
        @Test(arguments: ["closed", "tall", "wide"])
        func theSeriesBlocksLandWhereTheirGhostsWere(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            await SnapshotArtwork.tulsaKing()
            let loaded = try await FrameParity.frames(of: Self.series(.signedOut), in: pose)
            let loading = try await FrameParity.frames(of: Self.series(.loading), in: pose)
            let misses = FrameParity.misses(
                loading: loading,
                loaded: loaded,
                keys: ["hero", "cast", "season", "wall-focus", "wall-tile", "recommendations", "lower"],
                y: ["hero", "cast", "season", "wall-focus", "wall-tile"],
                // The demo recording's tiles predate their overviews (two
                // lines on a real tile), so their heights are checked on a
                // real tile below (`aWallTileIsItsGhostsHeight`).
                unsizedHeight: ["season", "lower", "wall-focus", "wall-tile"]
            )
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// A profile's overview on a device that has seen it before, its kept
        /// answer gone: the placeholder has the blocks it had last (the saved
        /// hint), so each lands in the lane and at the height its ghost had
        /// (overview-2).
        @Test(arguments: [LanesCase.littleWithMore] + LanesCase.all, ["closed", "tall", "wide"])
        func anOverviewsLanesLandWhereTheirGhostsWere(_ page: LanesCase, _ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let suite = "overview-parity-\(page.name)-\(poseName)"
            let defaults = try #require(UserDefaults(suiteName: suite))
            defaults.removePersistentDomain(forName: suite)
            defer { defaults.removePersistentDomain(forName: suite) }
            let path = "/api/app/u/\(page.username)/overview"
            let answers = [path: try page.answer()]
            func frames(hanging: Set<String>, prefix: String?) async throws -> [String: CGRect] {
                let model = AppModel(services: DemoServices.services(.signedIn, hanging: hanging, answers: answers), defaults: defaults)
                await model.refresh()
                let presenter = ProfilePresenter(session: ProfileSession(username: page.username))
                let root = NavigationStack { LibraryOverviewPage(session: presenter.session) }
                    .profilePresenter(presenter)
                    .environment(LibraryNavigation(selection: .overview))
                    .environment(model)
                return try await FrameParity.frames(of: root, in: pose, prefix: prefix)
            }
            let loaded = try await frames(hanging: [], prefix: nil)
            let loading = try await frames(hanging: [path], prefix: "placeholder-")
            let lanes = page.blocks.map { (page.fixture == "visitor" ? "visitor-lane-" : "owner-lane-") + $0 }
            // From the lanes' own top: what stands above them has its own rules.
            func fromTheTop(_ frames: [String: CGRect]) -> [String: CGRect] {
                let top = lanes.compactMap { frames[$0]?.minY }.min() ?? 0
                return frames.mapValues { $0.offsetBy(dx: 0, dy: -top) }
            }
            let misses = FrameParity.misses(loading: fromTheTop(loading), loaded: fromTheTop(loaded), keys: lanes, y: Set(lanes))
            #expect(misses.isEmpty, "\(page.name) \(poseName): \(misses.joined(separator: "; "))")
        }

        /// The wall's tile and Focus against their ghosts at each pose's
        /// column width, with an overview long enough for its two lines.
        @Test(arguments: [("closed", 318.0), ("tall", 252.0), ("wide", 339.0)])
        func aWallTileIsItsGhostsHeight(_ poseName: String, _ width: Double) throws {
            let pose: Pose = poseName == "closed" ? .closed : poseName == "tall" ? .tall : .wide
            let tile = try JSONDecoder().decode(EpisodeTile.self, from: Data(Self.tileJSON.utf8))
            let focus = try JSONDecoder().decode(Season.Focus.self, from: Data(#"{"description":"","left":"9 left in Season 1 · 6h","episode":\#(Self.tileJSON)}"#.utf8))
            let model = DemoServices.model(.signedOut)
            var pairs: [(String, AnyView, AnyView)] = [
                ("tile", AnyView(EpisodeTileView(episode: tile)), AnyView(TileGhost(look: .loading))),
            ]
            // Open wide Focus stands tall beside two tiles, as tall as their
            // row: it has no height of its own to compare.
            if pose != .wide {
                pairs.append(("focus", AnyView(FocusTile(focus: focus)), AnyView(FocusGhost(tall: false, look: .loading))))
            }
            for (name, real, ghost) in pairs {
                let realHeight = Self.height(of: real, width: width, pose: pose, model: model)
                let ghostHeight = Self.height(of: ghost, width: width, pose: pose, model: model)
                #expect(abs(realHeight - ghostHeight) <= FrameParity.tolerance, "\(poseName) \(name): ghost \(ghostHeight) vs real \(realHeight)")
            }
        }

        /// This week's ticket against its ghost, at the closed column and a
        /// row's 400 pt card.
        @Test(arguments: [("closed", 382.0), ("tall", 400.0)])
        func aThisWeekTicketIsItsGhostsHeight(_ poseName: String, _ width: Double) throws {
            let pose: Pose = poseName == "closed" ? .closed : .tall
            let item = try #require(HomeMe.placeholderFull.thisWeek.first)
            let model = DemoServices.model(.signedIn)
            let real = Self.height(of: AnyView(ScheduleTicketView(item: item)), width: width, pose: pose, model: model)
            let ghost = Self.height(of: AnyView(ScheduleTicketGhost()), width: width, pose: pose, model: model)
            #expect(abs(real - ghost) <= FrameParity.tolerance, "\(poseName): ghost \(ghost) vs real \(real)")
        }

        /// Continue watching against its ghost for one series (the card
        /// alone), two (a one-row lane) and the placeholder's full lane, the
        /// ghost drawn as a cold launch draws it (the saved hint's
        /// placeholder): neither the card nor the lane moves when the
        /// answer lands.
        @Test(arguments: ["closed", "tall", "wide"])
        func continueWatchingLandsWhereItsGhostWas(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let full = try #require(HomeMe.placeholderFull.continueWatching)
            for count in [1, 2, full.items.count] {
                // With the title row's sync note too: its ghost holds the
                // row's place (the note's words size it, so not its own box).
                for withNote in [false, true] {
                    var data = full
                    data.items = Array(full.items.prefix(count))
                    let note = withNote ? ContinueWatchingLayoutTests.note : nil
                    let loaded = try await FrameParity.frames(
                        of: Self.section(ContinueWatchingSection(continueWatching: data, syncNote: note)),
                        in: pose
                    )
                    let hint = HomeSlotHint(topSlot: .continueWatching, continueCount: count, hasSyncNote: withNote)
                    let placeholder = HomeMe.placeholder(for: hint)
                    let ghost = try #require(placeholder.continueWatching)
                    let loading = try await FrameParity.frames(
                        of: Self.section(ContinueWatchingGhost(data: ghost, syncNote: placeholder.syncNote != nil)),
                        in: pose
                    )
                    let keys = Set(loaded.keys).union(loading.keys).subtracting(["continue-sync"]).sorted()
                    let misses = FrameParity.misses(loading: loading, loaded: loaded, keys: keys, y: Set(keys))
                    let label = "\(poseName), \(count) series\(withNote ? ", sync note" : "")"
                    #expect(keys.contains("section"), "\(label): no frames recorded")
                    #expect(misses.isEmpty, "\(label): \(misses.joined(separator: "; "))")
                }
            }
        }

        /// A failed card (Pick one, What to binge) keeps the box
        /// its skeleton takes on the loading page, per kind and pose, so a
        /// retry that lands moves the page below no more than a first load does.
        @Test(arguments: ["closed", "tall", "wide"])
        func aFailedCardKeepsItsSkeletonsHeight(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            for kind: Home.Kind in [.pickOne, .bingeWall] {
                let skeleton = try #require(Home.placeholder.sections.first { $0.kind == kind })
                var failed = skeleton
                failed.failed = true
                failed.items = []
                failed.bingeWalls = nil
                let drawn = try await FrameParity.frames(of: Self.section(HomeSectionView(section: skeleton, retry: {})), in: pose)
                let failing = try await FrameParity.frames(of: Self.section(HomeSectionView(section: failed, retry: {})), in: pose)
                let card = try #require(drawn["section"], "\(poseName) \(kind): no card")
                let box = try #require(failing["section"], "\(poseName) \(kind): no failed box")
                #expect(card.height > 100, "\(poseName) \(kind): the card is \(card.height) tall")
                #expect(abs(card.height - box.height) <= FrameParity.tolerance, "\(poseName) \(kind): failed \(box.height) vs card \(card.height)")
            }
        }

        /// This week's tickets stack 12 apart closed, the web's phone
        /// (`WEEK_ITEM`'s 12 inside each ticket): a second ticket adds its
        /// own height and the gap.
        @Test func thisWeekStacksItsTicketsTwelveApart() throws {
            let week = HomeMe.placeholderFull.thisWeek
            let model = DemoServices.model(.signedIn)
            let width = 382.0
            let one = Self.height(of: AnyView(ThisWeekSection(items: Array(week.prefix(1)), head: .sample)), width: width, pose: .closed, model: model)
            let two = Self.height(of: AnyView(ThisWeekSection(items: Array(week.prefix(2)), head: .sample)), width: width, pose: .closed, model: model)
            let ticket = Self.height(of: AnyView(ScheduleTicketView(item: week[1])), width: width - 2 * Spacing.page, pose: .closed, model: model)
            #expect(abs(two - one - ticket - Spacing.s12) < 0.5, "one \(one), two \(two), ticket \(ticket)")
        }

        /// A block below the screen is told it's off screen, so its pulse
        /// never runs there (`GhostPulse` starts as on screen).
        @Test func aBlockBelowTheScreenIsToldItIsOffScreen() async throws {
            let seen = VisibilityLog()
            let root = ScrollView {
                VStack(spacing: 0) {
                    Color.clear.frame(height: 3000)
                    Color.white.frame(height: 40)
                        .onScrollVisibilityChange(threshold: 0.01) { seen.values.append($0) }
                }
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1))
            #expect(seen.values.last == false, "reported: \(seen.values)")
        }

        private static func height(of view: AnyView, width: Double, pose: Pose, model: AppModel) -> CGFloat {
            let sized = view
                .frame(width: width)
                .fixedSize(horizontal: false, vertical: true)
                .environment(\.pose, pose)
                .environment(model)
            let host = UIHostingController(rootView: sized)
            return host.sizeThatFits(in: CGSize(width: width, height: 4000)).height
        }

        private static let tileJSON = #"{"airDate":"2022-11-20","airDateText":"Nov 20, 2022","code":"S01E02","description":"Dwight builds his crew in Tulsa while his old family in New York starts to wonder what he is really up to out west, and whether he will ever come home.","episodeNumber":2,"mark":"open","record":null,"runtime":"38m","runtimeMinutes":38,"seasonNumber":1,"still":"","title":"Center of the Universe"}"#

        /// One Home section from the window's top, its frame recorded as
        /// `section`, on the signed-in demo.
        private static func section(_ view: some View) -> some View {
            VStack(spacing: 0) {
                view.recordsSnapshotFrame("section")
                Spacer(minLength: 0)
            }
            .environment(DemoServices.model(.signedIn))
        }

        private static func home(_ mode: DemoServices.Mode, pose: SnapshotWindow.Pose) -> some View {
            HomeRoot()
                .environment(DemoServices.model(mode))
                .environment(\.spotlightScreenHeight, pose.size.height)
        }

        /// The person page's head, ghost to loaded, within 0.5 pt (the owner,
        /// 10 Dec: no jumps): the route carries the name the cast row or cell
        /// drew, so the ghost sets it at the answer's size and nothing under
        /// it moves.
        @Test(arguments: ["closed", "tall", "wide"])
        func thePersonsHeadLandsWhereItsGhostWas(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let loaded = try await FrameParity.frames(of: Self.person(.signedOut, name: "Bryan Cranston"), in: pose)
            let loading = try await FrameParity.frames(of: Self.person(.loading, name: "Bryan Cranston"), in: pose, prefix: "placeholder-")
            let misses = Self.headMisses(loading: loading, loaded: loaded)
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// Without a name (a shared link) the ghost holds two lines at the
        /// display size, where a name that wraps once lands.
        @Test(arguments: ["closed", "tall", "wide"])
        func aNamelessGhostHoldsTwoLines(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            var twoLines = try JSONDecoder().decode(PersonPage.self, from: Data(DemoPersonData.cranston.utf8))
            twoLines.name = "Bryan\nCranston"
            twoLines.nameFit = nil
            let loaded = try await FrameParity.frames(
                of: NavigationStack {
                    PersonPageView(page: twoLines, me: nil, loading: false, filter: .constant(.all), open: { _ in }, retry: {})
                        .toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut)),
                in: pose
            )
            let loading = try await FrameParity.frames(of: Self.person(.loading, name: ""), in: pose, prefix: "placeholder-")
            let misses = Self.headMisses(loading: loading, loaded: loaded)
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// The family's lines, and so the head's height, come with the
        /// answer: for those only where they start counts.
        private static func headMisses(loading: [String: CGRect], loaded: [String: CGRect]) -> [String] {
            let head = ["person-portrait", "person-name", "person-facts", "person-links", "person-biography"]
            return FrameParity.misses(
                loading: loading,
                loaded: loaded,
                keys: head + ["person-family", "person-header", "person-known-for"],
                y: Set(head + ["person-family", "person-header"]),
                unsizedHeight: ["person-family", "person-header"],
                tolerance: 0.5
            )
        }

        private static func person(_ mode: DemoServices.Mode, name: String) -> some View {
            NavigationStack {
                PersonScreen(route: PersonRoute(id: 17_419, name: name))
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(DemoServices.model(mode))
        }

        private static func series(_ mode: DemoServices.Mode) -> some View {
            NavigationStack {
                SeriesScreen(id: 153_312)
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(DemoServices.model(mode))
        }
    }
}

/// What `onScrollVisibilityChange` reported, in order.
@MainActor
private final class VisibilityLog {
    var values: [Bool] = []
}

extension HomeMe.ThisWeekHead {
    /// A heading for layout tests: the app has no words of its own for it.
    static let sample = HomeMe.ThisWeekHead(subtitle: "From the series you follow", title: "This week for you")
}
