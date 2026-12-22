import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The profile open wide at the two widths a page gets: the Library's
    /// detail column beside its menu, and the whole window. Each pair of lanes sits side by side only
    /// where both keep their minimum (10 Dec: in the detail column the year
    /// beside Pick one got about 40 pt and broke a word per line).
    @MainActor
    struct ProfileWideLayoutTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let pose = SnapshotWindow.wide
        /// The page's right edge: the vertical bar's room, then the margin.
        private static let contentMaxX = pose.size.width - pose.bar - Spacing.page

        @Test func ownProfileInTheLibraryDetailColumnStacksItsLanes() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let root = LibraryRoot(navigation: LibraryNavigation(selection: .overview)).environment(model)
            let lanes = try await render(root, name: "profile-wide-library", expecting: ["lanes-leading", "lanes-trailing", "tail-leading", "tail-trailing"])

            // The detail column is narrower than two lanes: everything stacks,
            // Pick one above the year so far.
            for pair in ["lanes", "tail"] {
                let leading = try #require(lanes["\(pair)-leading"])
                let trailing = try #require(lanes["\(pair)-trailing"])
                #expect(trailing.minY > leading.maxY, "\(pair)")
                #expect(abs(trailing.minX - leading.minX) < 1, "\(pair)")
                #expect(abs(trailing.width - leading.width) < 1, "\(pair)")
            }
        }

        @Test func ownProfileAcrossTheWholeWindowSplitsAtTheFold() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let presenter = ProfilePresenter(session: ProfileSession(username: "alex"))
            let root = NavigationStack { LibraryOverviewPage(session: presenter.session) }
                .profilePresenter(presenter)
                .environment(LibraryNavigation(selection: .overview))
                .environment(model)
            let lanes = try await render(root, name: "profile-wide-full", expecting: ["lanes-leading", "lanes-trailing", "tail-leading", "tail-trailing"])

            // The lanes, and Pick one beside the year so far.
            for pair in ["lanes", "tail"] {
                let leading = try #require(lanes["\(pair)-leading"])
                let trailing = try #require(lanes["\(pair)-trailing"])
                #expect(abs(trailing.minY - leading.minY) < 1, "\(pair)")
                #expect(trailing.minX > leading.maxX, "\(pair)")
            }
        }

        @Test func aMembersLibraryBesideItsMenuStacksItsLanes() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            // A member's Library over Home: its menu beside the page.
            let root = MemberLibrary(session: ProfileSession(username: "mara")).environment(model)
            let lanes = try await render(
                root,
                name: "member-wide-library",
                expecting: ["lanes-leading", "lanes-trailing", "tail-leading", "tail-trailing"]
            )

            let both = try #require(lanes["lanes-leading"])
            let also = try #require(lanes["lanes-trailing"])
            #expect(also.minY > both.maxY)
        }

        @Test func memberProfileAcrossTheWholeWindowSplitsAtTheFold() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            // The page with the whole window (the layout rule, wherever a
            // page gets it).
            let presenter = ProfilePresenter(session: ProfileSession(username: "mara"))
            let root = NavigationStack { LibraryOverviewPage(session: presenter.session) }
                .profilePresenter(presenter)
                .environment(LibraryNavigation(selection: .overview))
                .environment(model)
            let lanes = try await render(
                root,
                name: "member-wide-full",
                expecting: ["lanes-leading", "lanes-trailing", "tail-leading", "tail-trailing"]
            )

            let both = try #require(lanes["lanes-leading"])
            let also = try #require(lanes["lanes-trailing"])
            #expect(abs(also.minY - both.minY) < 1)
        }

        /// From your circle across the whole window (the Library's sidebar
        /// away): the first card is as wide as the row, so it lines up with
        /// the blocks above it, and the next one peeks in the page's margin
        /// past the column (16 Dec: the owner's call, over the web's
        /// one-card-and-64-of-the-next). It was the fold's leading pane less
        /// the peek, whatever room the page had (13 Dec).
        @Test func circlePicksTakeTheWholePagesRoom() async throws {
            let shown = try await circlePicks(in: Self.pose)
            let first = try #require(shown.cards.first)
            let second = try #require(shown.cards.dropFirst().first)
            // The page's edge is the row's: the simulator keeps its own room beside the bar.
            #expect(abs(first.minX - shown.row.minX) < 1, "the first card starts at \(first.minX), the page at \(shown.row.minX)")
            #expect(abs(first.width - shown.row.width) < 1, "the first card is \(first.width) pt wide in a \(shown.row.width) pt row")
            #expect(abs(second.minX - first.maxX - Spacing.s16) < 1, "the gutter is \(second.minX - first.maxX)")
        }

        /// The same row in the Library's column beside its sidebar (390),
        /// narrower than the fold's leading pane: still the column's width,
        /// the width of the blocks above it.
        @Test func circlePicksTakeTheLibrarysColumn() async throws {
            let shown = try await circlePicks(in: Self.pose, column: 390)
            let first = try #require(shown.cards.first)
            #expect(abs(shown.row.width - 390) < 1, "the row is \(shown.row.width) pt wide")
            #expect(abs(first.width - 390) < 1, "the first card is \(first.width) pt wide")
        }

        /// Closed and held tall the same: the page's width, the next card
        /// peeking in the page's margin.
        @Test func circlePicksTakeThePhonesPage() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                let shown = try await circlePicks(in: pose)
                let first = try #require(shown.cards.first)
                #expect(abs(first.width - shown.row.width) < 1, "\(pose.name): the first card is \(first.width) pt wide in a \(shown.row.width) pt row")
            }
        }

        /// From your circle with three picks, hosted as a page gives it
        /// (`column`: the Library's, narrower than the window): the row's
        /// frame and the cards it drew, first to last.
        private func circlePicks(in pose: SnapshotWindow.Pose, column: CGFloat? = nil) async throws -> (row: CGRect, cards: [CGRect]) {
            let circle = try JSONDecoder().decode(ProfileOverview.Circle.self, from: Data(#"""
            {"followingCount": 8, "picks": [
              {"backdrop": "", "backdropColor": "", "logo": "", "logoRatio": null, "people": [], "reason": "A favourite of both your closest matches.", "seasonsEpisodes": "5 seasons, 84 episodes", "seriesId": 9101, "slug": "", "title": "Arrested Development", "year": "2003–2019"},
              {"backdrop": "", "backdropColor": "", "logo": "", "logoRatio": null, "people": [], "reason": "Both your closest matches finished it.", "seasonsEpisodes": "1 season, 7 episodes", "seriesId": 9102, "slug": "", "title": "Midnight Mass", "year": "2021"},
              {"backdrop": "", "backdropColor": "", "logo": "", "logoRatio": null, "people": [], "reason": "A favourite of someone you follow.", "seasonsEpisodes": "3 seasons, 14 episodes", "seriesId": 9103, "slug": "", "title": "Squid Game", "year": "2021–2025"}
            ]}
            """#.utf8))
            let section = ProfileFromCircleSection(circle: circle, isDayZero: false)
                .padding(.vertical, Spacing.s32)
            // The page's margin outside the column, as a page gives it
            let page = ScrollView { section.frame(width: column).padding(.horizontal, Spacing.page) }
                .background(Color(.ground))
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(NavigationStack { page }, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(30)
            try save(window, name: "circle-picks-\(pose.name)\(column == nil ? "" : "-column")")
            let row = try #require(SnapshotFrames.frames["overview-circle"], "the row never drew")
            let cards = [9101, 9102, 9103].compactMap { SnapshotFrames.frames["overview-circle-pick-\($0)"] }
            return (row, cards)
        }

        /// Shows `root` open wide, scrolls through the page (saving a PNG per
        /// screen), and checks every lane that drew: at least its minimum
        /// wide and inside the page's right edge. Returns the lanes' frames.
        private func render(_ root: some View, name: String, expecting names: [String]) async throws -> [String: CGRect] {
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: Self.pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))

            var lanes: [String: CGRect] = [:]
            var slice = 0
            try save(window, name: "\(name)-s\(slice)")
            if let scroll = SnapshotWindow.primaryScroll(in: window) {
                let maxY = max(0, scroll.contentSize.height - scroll.bounds.height)
                var y: CGFloat = 0
                while y < maxY {
                    y = min(maxY, y + Self.pose.size.height * 0.8)
                    scroll.setContentOffset(CGPoint(x: 0, y: y), animated: false)
                    await SnapshotWindow.frames(20)
                    slice += 1
                    try save(window, name: "\(name)-s\(slice)")
                    for key in names {
                        if let frame = SnapshotFrames.frames["overview-\(key)"] { lanes[key] = frame }
                    }
                }
            }
            for key in names {
                if let frame = SnapshotFrames.frames["overview-\(key)"] { lanes[key] = frame }
            }

            for key in names {
                let frame = try #require(lanes[key], "\(key) never drew")
                #expect(frame.width >= ProfileLane.minimumWidth, "\(key) is \(frame.width) pt wide")
                #expect(frame.maxX <= Self.contentMaxX + 1, "\(key) runs to \(frame.maxX)")
            }
            return lanes
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}

/// The fold split with a minimum pane width, as numbers: the whole window
/// open wide (821 pt of page, the fold's 423 + 40 + 358) splits; the
/// Library's detail column (390) stacks; without a minimum nothing changes.
@MainActor
struct FoldPanesMinimumTests {
    private let profile = FoldPanesLayout(split: 423, stackSpacing: 0, minimumPaneWidth: ProfileLane.minimumWidth)

    @Test func theWholeWindowSplitsAtTheFold() {
        #expect(profile.resolvedSplit(in: 821) == 423)
    }

    @Test func theLibraryDetailColumnStacks() {
        #expect(profile.resolvedSplit(in: 390) == nil)
        // The trailing pane one point short of its minimum stacks too.
        #expect(profile.resolvedSplit(in: 423 + Spacing.foldGap + ProfileLane.minimumWidth - 1) == nil)
        #expect(profile.resolvedSplit(in: 423 + Spacing.foldGap + ProfileLane.minimumWidth) == 423)
    }

    @Test func noWidthToFillKeepsTheWindowsSplit() {
        #expect(profile.resolvedSplit(in: nil) == 423)
    }

    @Test func withoutAMinimumTheSplitIsTheWindows() {
        let plain = FoldPanesLayout(split: 423, stackSpacing: 0)
        #expect(plain.resolvedSplit(in: 390) == 423)
        #expect(FoldPanesLayout(split: nil, stackSpacing: 0, minimumPaneWidth: 336).resolvedSplit(in: 821) == nil)
    }
}

extension WindowSuites {
    /// The owner's lanes as one view (`ProfileOwnerLanes`), hosted on a page
    /// in every pose: every lane the overview answer carries is drawn (10
    /// Dec: Out now, Coming up, the season ledger and the rest were drawn
    /// nowhere in the Library), none under its minimum width, and its ghost
    /// on the placeholder answer has no Out now glow.
    @MainActor
    struct ProfileOwnerLanesTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let lanes = ["almostDone", "seasonLedger", "paused", "outNow", "catchingUp", "comingUp", "circle"]
        private static let leadingLanes: Set = ["almostDone", "seasonLedger", "paused"]

        @Test func everyLaneTheAnswerCarriesIsDrawn() async throws {
            let overview = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let owner = try #require(overview.owner)
            #expect(owner.almostDone != nil && owner.seasonLedger != nil && owner.paused != nil)
            #expect(owner.outNow != nil && owner.catchingUp != nil && owner.comingUp != nil && owner.circle != nil)
            try await draw(owner, loading: false, name: "owner-lanes")
        }

        @Test func theGhostDrawsEveryLane() async throws {
            let owner = try #require(ProfileOverview.placeholder(owner: true).owner)
            try await draw(owner, loading: true, name: "owner-lanes-ghost")
        }

        /// Each right-hand lane alone at the closed column's 318 pt, and a
        /// Coming up ticket at the card's 282 inside it: none may ask for
        /// more (10 Dec: the stack came out 10 pt wider, 24 as its ghost).
        @Test(arguments: [false, true])
        func eachTrailingLaneFitsTheClosedColumn(_ loading: Bool) async throws {
            let answer: ProfileOverview = try loading
                ? ProfileOverview.placeholder(owner: true)
                : JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let owner = try #require(answer.owner)
            let outNow = try #require(owner.outNow)
            let catchingUp = try #require(owner.catchingUp)
            let comingUp = try #require(owner.comingUp)
            let ticket = try #require(comingUp.tickets.first)
            let model = DemoServices.model(.signedIn)
            let session = ProfileSession(username: "alex")
            let column: CGFloat = 318
            let probes = VStack(alignment: .leading, spacing: Spacing.s20) {
                ProfileOutNowLane(session: session, outNow: outNow, toast: ToastCenter())
                    .recordsSnapshotFrame("probe-outNow").frame(width: column)
                ProfileCatchingUpLane(catchingUp: catchingUp, isDayZero: false, toast: ToastCenter())
                    .recordsSnapshotFrame("probe-catchingUp").frame(width: column)
                ProfileComingUpLane(comingUp: comingUp)
                    .recordsSnapshotFrame("probe-comingUp").frame(width: column)
                ScheduleTicketView(item: ticket, source: "probe")
                    .recordsSnapshotFrame("probe-ticket").frame(width: column - 36)
            }
            .ghostPulse(loading)
            .placeholderPage(loading)
            let root = NavigationStack { ScrollView { probes }.background(Color(.ground)) }.environment(model)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(60)
            for (name, width) in [("outNow", column), ("catchingUp", column), ("comingUp", column), ("ticket", column - 36)] {
                let frame = try #require(SnapshotFrames.frames["probe-\(name)"])
                #expect(frame.width <= width + 0.5, "\(loading ? "ghost " : "")\(name) asks \(frame.width) pt of \(width)")
            }
        }

        /// The answer's date says "Premiered" itself; a season still to come
        /// counts from the app's day.
        @Test func aCatchingUpRowSaysWhenItsNextSeasonPremieres() async throws {
            var lane = try #require(try JSONDecoder().decode(ProfileOverview.self, from: Data(TestPictures.answer("profile-overview/owner").utf8)).owner?.catchingUp)
            let next = try #require(lane.items.firstIndex { $0.runway != nil })
            lane.items = [lane.items[next]]
            let premiere = try #require(lane.items[0].runway?.airDate)
            let dayBefore = try Date(premiere, strategy: .iso8601.year().month().day()).addingTimeInterval(-86_400)
            #expect(try await Self.words(lane, today: dayBefore).contains("1 day to the premiere"))

            lane.items[0].runway?.kind = .outNow
            lane.items[0].runway?.date = "Premiered Wed Nov 18"
            let words = try await Self.words(lane, today: dayBefore)
            #expect(words.contains("Premiered Wed Nov 18") && !words.contains("Premiered Premiered"), "\(words)")
        }

        private static func words(_ lane: ProfileOverview.CatchingUp, today: Date) async throws -> String {
            let root = NavigationStack {
                ProfileCatchingUpLane(catchingUp: lane, isDayZero: false, toast: ToastCenter())
            }
            .environment(DemoServices.model(.signedIn))
            .environment(\.today, today)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(20)
            return AccessibilityTree.swipeOrder(in: window).joined(separator: " | ")
        }

        private func draw(_ owner: ProfileOverview.Owner, loading: Bool, name: String) async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                let session = ProfileSession(username: "alex")
                let page = ScrollView {
                    ProfileOwnerLanes(
                        session: session,
                        owner: owner,
                        isDayZero: false,
                        toast: ToastCenter(),
                        sectionGap: Spacing.s48
                    )
                    .ghostPulse(loading)
                    .placeholderPage(loading)
                    .padding(.horizontal, Spacing.page)
                    .padding(.vertical, Spacing.s32)
                }
                let root = NavigationStack { page.background(Color(.ground)) }
                    .environment(model)
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(60)

                var drawn: [String: CGRect] = [:]
                func collect() {
                    for lane in Self.lanes {
                        if let frame = SnapshotFrames.frames["owner-lane-\(lane)"], frame.height > 0 { drawn[lane] = frame }
                    }
                }
                collect()
                try save(window, name: "\(name)-\(pose.name)-s0")
                var edge = pose.size.width - pose.bar - Spacing.page
                if let scroll = SnapshotWindow.primaryScroll(in: window) {
                    edge = scroll.convert(scroll.bounds, to: window).maxX - Spacing.page
                    let maxY = max(0, scroll.contentSize.height - scroll.bounds.height)
                    var y: CGFloat = 0
                    var slice = 0
                    while y < maxY {
                        y = min(maxY, y + pose.size.height * 0.8)
                        scroll.setContentOffset(CGPoint(x: 0, y: y), animated: false)
                        await SnapshotWindow.frames(20)
                        slice += 1
                        collect()
                        try save(window, name: "\(name)-\(pose.name)-s\(slice)")
                    }
                }
                // Paired, both panes keep the minimum; stacked, each lane
                // fills the one column the page gives it.
                let leading = try #require(SnapshotFrames.frames["overview-lanes-leading"])
                let trailing = try #require(SnapshotFrames.frames["overview-lanes-trailing"])
                let paired = trailing.minX > leading.maxX
                if paired {
                    #expect(leading.width >= ProfileLane.minimumWidth - 1, "\(pose.name): left lanes are \(leading.width) pt wide")
                    #expect(trailing.width >= ProfileLane.minimumWidth - 1, "\(pose.name): right lanes are \(trailing.width) pt wide")
                } else {
                    let lanes = SnapshotFrames.frames.filter { $0.key.hasPrefix("owner-lane-") }
                        .map { "\($0.key)=\($0.value.width)" }.sorted().joined(separator: " ")
                    #expect(abs(leading.width - trailing.width) < 1, "\(pose.name): left \(leading.width), right \(trailing.width); \(lanes)")
                }
                for lane in Self.lanes {
                    let frame = drawn[lane]
                    #expect(frame != nil, "\(pose.name): \(lane) isn't drawn")
                    if let frame, lane != "circle" {
                        let pane = Self.leadingLanes.contains(lane) ? leading : trailing
                        #expect(frame.width >= pane.width - 1, "\(pose.name): \(lane) is \(frame.width) pt in a \(pane.width) pt pane")
                        #expect(frame.maxX <= edge + 1, "\(pose.name): \(lane) runs to \(frame.maxX)")
                    }
                }
            }
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}
