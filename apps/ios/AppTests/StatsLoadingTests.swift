import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Stats' year page while its answer loads, as it lands and across a
    /// year switch, in both Libraries it's drawn in (your Your year and a
    /// member's Stats, their Library pushed on a stack), per Duo pose (owner on the Duo, 10 Dec: the
    /// loading state was all over the place). The web's rule: the
    /// placeholder and the loaded page share their layout, so nothing moves
    /// when the data arrives (`e2e/placeholders-stats.spec.ts`).
    /// `SNAPSHOT_DIR` keeps the PNGs and the ghost-to-loaded frame strips.
    @MainActor
    struct StatsLoadingTests {
        enum Host: String, CaseIterable, Sendable {
            /// Your Library's Your year: the years in the sidebar's panel open
            /// wide and held tall (slid in), the toolbar's Years closed.
            case library
            /// A member's Library's Stats, the same split view pushed over a
            /// stack: the same panel and Years.
            case member

            /// The block above the year's column, which never loads with it.
            var anchor: String { "library-year-top" }

            var username: String {
                switch self {
                case .library: "alex"
                case .member: "mara"
                }
            }

            func path(_ year: Int) -> String { "/api/app/u/\(username)/stats/\(year)" }
        }

        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]
        private static let year = 2026
        /// The web's blocks, as the page names them (`placeholders-stats`).
        private static let blocks = [
            "stats-glance", "stats-shows", "stats-first-last", "stats-finished", "stats-every-day", "stats-when",
            "stats-night", "stats-new", "stats-genres", "stats-services", "stats-map", "stats-popular",
        ]

        // MARK: - Ghost against loaded, block by block

        /// The ghost page against the page loaded with the contract's answer
        /// (`contract/app/profile-stats/current.json`, the answer the
        /// placeholder is shaped from: the same keys and counts, as the web's
        /// stub is its skeletons'): every block in the same place and size,
        /// within 1 pt, the whole page laid out.
        @Test(arguments: Host.allCases)
        func everyBlockLandsWhereItsGhostWas(_ host: Host) async throws {
            let fixture = try Self.contractAnswer()
            var misses: [String] = []
            for pose in Self.poses {
                let loading = try await Self.pageFrames(host, in: pose, prefix: "placeholder-") {
                    DemoServices.model(.signedIn, hanging: [host.path(2026)])
                }
                let loaded = try await Self.pageFrames(host, in: pose, prefix: nil) {
                    DemoServices.model(.signedIn, answers: [host.path(2026): fixture])
                }
                let keys = Self.blocks.filter { loading[$0] != nil || loaded[$0] != nil }
                #expect(keys.count >= 9, "\(host) \(pose.name): only \(keys) drawn")
                let found = FrameParity.misses(
                    loading: loading,
                    loaded: loaded,
                    keys: keys,
                    y: Set(keys),
                    tolerance: 1
                ).map { "\(pose.name) \($0)" }
                misses += found
                if !found.isEmpty {
                    misses.append("\(pose.name) loading \(Self.dump(loading)) loaded \(Self.dump(loaded))")
                }
            }
            #expect(misses.isEmpty, "\(host): \(misses.joined(separator: "; "))")
        }

        // MARK: - The loaded marks

        /// How the year's answer reaches the page.
        enum Path: String, CaseIterable {
            /// The ghosts first, the answer after.
            case cold
            /// The answer as the page mounts.
            case sameFrame
            /// The answer already held when the page mounts.
            case cachedAtMount
            /// Another year picked, read for the first time.
            case switchedAway
            /// Back to the year already read.
            case switchedBack
            /// The page left and opened again on the same session.
            case reentered
        }

        /// The charts every loaded page draws, by their marks' key (both
        /// hosts draw the phone's form beside the sidebar).
        private static let charts = ["week", "hours", "every-day", "genres", "gantt"]

        /// Loaded, every chart draws its marks with a size (the week bars,
        /// the hours and weekdays, every day, the map, the genre, service
        /// and new-or-back shares, the Gantt and its minimap), and every tile
        /// names itself whole, on every way the answer can arrive, in every
        /// pose and both hosts (owner on the Duo, 10 Dec: beside the sidebar
        /// the week bars had no width, "Added to favourites" was cut short,
        /// and "graphs don't always render"). The web's tiles never truncate:
        /// they're `whitespace-nowrap` in a column that has the room.
        @Test(arguments: Host.allCases)
        func everyChartDrawsItsMarksOnEveryPath(_ host: Host) async throws {
            let fixture = try Self.contractAnswer()
            let labels = try Self.tileLabels()
            var misses: [String] = []
            for pose in Self.poses {
                var drawn: [Path: [String: CGRect]] = [:]

                let gate = DemoGate([host.path(2026)])
                let coldModel = DemoServices.model(.signedIn, gates: [gate], answers: [host.path(2026): fixture])
                await coldModel.refresh()
                let coldSession = ProfileSession(username: host.username, currentYear: Self.year)
                let cold = try Self.showTall(host, session: coldSession, model: coldModel, in: pose)
                _ = try await Self.settled(prefix: "placeholder-")
                await gate.open()
                drawn[.cold] = try await Self.marks { coldSession.stats != nil }
                cold.isHidden = true

                let model = DemoServices.model(.signedIn, answers: [host.path(2026): fixture])
                await model.refresh()
                let session = ProfileSession(username: host.username, currentYear: Self.year)
                let window = try Self.showTall(host, session: session, model: model, in: pose)
                drawn[.sameFrame] = try await Self.marks { session.stats != nil }
                SnapshotFrames.frames = [:]
                Self.switchYear(session, to: 2025, model: model)
                drawn[.switchedAway] = try await Self.marks { session.stats?.year == 2025 }
                Self.switchYear(session, to: Self.year, model: model)
                drawn[.switchedBack] = try await Self.marks { session.stats?.year == Self.year }
                window.isHidden = true
                let again = try Self.showTall(host, session: session, model: model, in: pose)
                drawn[.reentered] = try await Self.marks { session.stats?.year == Self.year }
                again.isHidden = true

                let heldModel = DemoServices.model(.signedIn, answers: [host.path(2026): fixture])
                await heldModel.refresh()
                let held = ProfileSession(username: host.username, currentYear: Self.year)
                await held.loadStats(year: Self.year, model: heldModel)
                let heldWindow = try Self.showTall(host, session: held, model: heldModel, in: pose)
                drawn[.cachedAtMount] = try await Self.marks { held.stats != nil }
                heldWindow.isHidden = true

                // Beside the Library's sidebar the page is the phone's form.
                let required = Self.charts
                for path in Path.allCases {
                    let marks = drawn[path] ?? [:]
                    let name = "\(pose.name) \(path.rawValue)"
                    for chart in required where !marks.keys.contains(where: { $0.hasPrefix("chart-\(chart)") }) {
                        misses.append("\(name) \(chart): no marks")
                    }
                    for (key, frame) in marks where key.hasPrefix("chart-") && (frame.width < 1 || frame.height < 1) {
                        misses.append("\(name) \(key) \(frame.size)")
                    }
                    let weekTallest = marks.filter { $0.key.hasPrefix("chart-week-") }.map(\.value.height).max() ?? 0
                    if weekTallest < 40 { misses.append("\(name) week peak \(weekTallest) pt tall") }
                    for (index, label) in labels.enumerated() where path != .switchedAway {
                        guard let frame = marks["stats-tile-label-\(index)"] else {
                            misses.append("\(name) no label \(index)")
                            continue
                        }
                        let ideal = Self.idealWidth(label)
                        if frame.width < ideal - 0.5 {
                            misses.append("\(name) \"\(label)\" \(Int(frame.width)) of \(Int(ideal)) pt")
                        }
                    }
                }
            }
            #expect(misses.isEmpty, "\(host): \(misses.joined(separator: "; "))")
        }

        // MARK: - The header holds still

        /// In one window: the page's head (the page's top or the profile
        /// header), the Years panel and the year's glance
        /// stay where they are, within 1 pt, as the answer lands, as another
        /// year is picked (its ghosts under the kept head) and as that year
        /// lands. The panel's ghost rows are the web's three, so its height
        /// comes with the answer; across the switch it holds still whole.
        @Test(arguments: Host.allCases)
        func theHeaderNeverMoves(_ host: Host) async throws {
            var misses: [String] = []
            for pose in Self.poses {
                // The Library's years are in the sidebar wherever there is one:
                // beside the page open wide, slid away held tall; elsewhere
                // the toolbar's Years (no pills, owner 10 Dec).
                let panel = pose.name == SnapshotWindow.wide.name
                let head = [host.anchor, "stats-glance"] + (panel ? ["years-panel"] : [])
                let gate26 = DemoGate([host.path(2026)])
                let gate25 = DemoGate([host.path(2025)])
                let model = DemoServices.model(.signedIn, gates: [gate26, gate25])
                await model.refresh()
                let session = ProfileSession(username: host.username, currentYear: Self.year)
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(Self.page(host, session: session, model: model), in: pose)
                defer { window.isHidden = true }

                let ghosts = try await Self.settled(prefix: "placeholder-")
                await gate26.open()
                let landed = try await Self.settled(prefix: nil, until: { session.stats != nil })
                Self.switchYear(session, to: 2025, model: model)
                let switching = try await Self.settled(prefix: "placeholder-")
                await gate25.open()
                let switched = try await Self.settled(prefix: nil, until: { session.stats?.year == 2025 })

                for (name, frames) in [("landed", landed), ("switching", switching), ("switched", switched)] {
                    misses += FrameParity.misses(
                        loading: ghosts,
                        loaded: frames,
                        keys: head,
                        y: Set(head),
                        unsizedHeight: ["years-panel"],
                        tolerance: 1
                    ).map { "\(pose.name) \(name) \($0)" }
                }
                if panel {
                    for (name, frames) in [("switching", switching), ("switched", switched)] {
                        misses += FrameParity.misses(loading: landed, loaded: frames, keys: ["years-panel"], y: ["years-panel"], tolerance: 1)
                            .map { "\(pose.name) panel \(name) \($0)" }
                    }
                }
            }
            #expect(misses.isEmpty, "\(host): \(misses.joined(separator: "; "))")
        }

        // MARK: - Where the years are

        /// No year pills in the page whatever holds the years (owner, 10 Dec):
        /// the sidebar's panel, or else the toolbar's Years.
        @Test(arguments: [false, true])
        func thePageHasNoYearPills(_ sidebarHolds: Bool) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex", currentYear: Self.year)
            let page = NavigationStack {
                LibraryYearPage(session: session)
                    .environment(\.librarySidebarHostsPanel, sidebarHolds)
            }
            .profilePresenter(ProfilePresenter(session: session))
            .environment(model)
            _ = try await FrameParity.frames(of: page, in: SnapshotWindow.tall)
            let keys = SnapshotFrames.frames.keys
            #expect(keys.contains("stats-glance") || keys.contains("placeholder-stats-glance"))
            let pills = keys.contains("stats-years") || keys.contains("placeholder-stats-years")
            #expect(!pills)
        }

        // MARK: - A year with nothing in it

        /// The web's `EmptyYear`: one quiet line naming the member, and
        /// See {year} to the newest year with stats (STATE-GAPS row 40).
        @Test func anEmptyYearSaysSoAndLinksTheLatestYear() async throws {
            let url = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent()
                .deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/profile-stats/current.json")
            var answer = try #require(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
            answer["empty"] = true
            answer["latestNonEmptyYear"] = 2025
            let body = String(decoding: try JSONSerialization.data(withJSONObject: answer), as: UTF8.self)
            let model = DemoServices.model(.signedIn, answers: ["/api/app/u/mara/stats/2026": body])
            await model.refresh()
            let session = ProfileSession(username: "mara", currentYear: Self.year)
            let page = NavigationStack { LibraryYearPage(session: session) }
                .profilePresenter(ProfilePresenter(session: session))
                .environment(model)
            SnapshotFrames.frames = [:]
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(page, in: SnapshotWindow.tall)
            defer { window.isHidden = true }

            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["stats-empty-year"] != nil }, limit: 300))
            #expect(AccessibilityTree.element(labelled: "mara has nothing logged with a date in 2026.", in: window) != nil)
            #expect(AccessibilityTree.element(labelled: "See 2025", in: window) != nil)
        }

        // MARK: - Share

        /// The year's Share is a toolbar action beside Back, as Library's
        /// Share (owner, 10 Dec: native toolbar buttons only), never a
        /// button inline by the year's numeral: closed and open wide.
        @Test func theYearsShareIsOnTheToolbarOnly() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let session = ProfileSession(username: "alex")
                let page = LibrarySplitView(navigation: LibraryNavigation(selection: .year), presenter: ProfilePresenter(session: session))
                    .environment(model)
                SnapshotFrames.frames = [:]
                AccessibilityTree.enable()
                let window = try SnapshotWindow.show(page, in: pose)
                defer { window.isHidden = true }

                let share = { BarItems.shown(in: window).first { $0.label.hasPrefix("Share your 2") } }
                // Share is on the bar from the first frame (disabled on the
                // placeholder year), so wait for the year itself too.
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["stats-glance"] != nil }, limit: 300), "\(pose.name): the year never drew")
                #expect(share() != nil, "\(pose.name): no Share on the toolbar: \(BarItems.shown(in: window).map(\.label))")
                #expect(AccessibilityTree.element(labelled: "Share", in: window) == nil, "\(pose.name): a Share inline on the page")
            }
        }

        // MARK: - Snapshots

        /// Each pose loading, loaded, switching year and switched, and a
        /// strip of the landing (every third frame), for the eye.
        @Test(arguments: Host.allCases)
        func theYearPageInEveryPose(_ host: Host) async throws {
            for pose in Self.poses {
                let gate26 = DemoGate([host.path(2026)])
                let gate25 = DemoGate([host.path(2025)])
                let model = DemoServices.model(.signedIn, gates: [gate26, gate25])
                await model.refresh()
                let session = ProfileSession(username: host.username, currentYear: Self.year)
                let name = "stats-\(host.rawValue)-\(pose.name)"
                let window = try SnapshotWindow.show(Self.page(host, session: session, model: model), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1500))
                try Self.save(SnapshotWindow.draw(window), "\(name)-1-loading")

                await gate26.open()
                var strip: [UIImage] = [SnapshotWindow.draw(window)]
                for _ in 0..<12 {
                    await SnapshotWindow.frames(3)
                    strip.append(SnapshotWindow.draw(window))
                }
                try Self.save(Self.strip(strip), "\(name)-strip")
                try await Task.sleep(for: .milliseconds(1500))
                #expect(session.stats != nil)
                try Self.save(SnapshotWindow.draw(window), "\(name)-2-loaded")

                Self.switchYear(session, to: 2025, model: model)
                try await Task.sleep(for: .milliseconds(800))
                try Self.save(SnapshotWindow.draw(window), "\(name)-3-switching")
                await gate25.open()
                try await Task.sleep(for: .milliseconds(1500))
                #expect(session.stats?.year == 2025)
                try Self.save(SnapshotWindow.draw(window), "\(name)-4-switched")
            }
        }

        // MARK: - Support

        private static func page(_ host: Host, session: ProfileSession, model: AppModel) -> AnyView {
            switch host {
            case .library:
                AnyView(
                    LibrarySplitView(navigation: LibraryNavigation(selection: .year), presenter: ProfilePresenter(session: session))
                        .environment(model)
                )
            case .member:
                AnyView(
                    MemberLibrary(session: session, navigation: LibraryNavigation(selection: .year))
                        .environment(model)
                )
            }
        }

        /// What the Years sheet and the Years panel do.
        private static func switchYear(_ session: ProfileSession, to year: Int, model: AppModel) {
            session.pickStatsYear(year, model: model)
        }

        /// The page's frames with the whole page laid out (a viewport taller
        /// than the page), in the page's own coordinates: y from the block
        /// above the year (a lazy stack keeps its scroll anchor while the tall
        /// viewport lays it out, moving the page by a different amount per run).
        private static func pageFrames(
            _ host: Host,
            in pose: SnapshotWindow.Pose,
            prefix: String?,
            model: () -> AppModel
        ) async throws -> [String: CGRect] {
            let model = model()
            await model.refresh()
            let session = ProfileSession(username: host.username, currentYear: year)
            let frames = try await FrameParity.frames(of: page(host, session: session, model: model), in: pose, height: 6000, prefix: prefix)
            let anchor = try #require(
                SnapshotFrames.frames[host.anchor] ?? SnapshotFrames.frames["placeholder-\(host.anchor)"],
                "\(host) \(pose.name): no \(host.anchor)"
            )
            return frames.mapValues { $0.offsetBy(dx: 0, dy: -anchor.minY) }
        }

        /// The frames once they stop changing (and `until` holds), `prefix`
        /// taken off the keys that carry it.
        private static func settled(prefix: String?, until done: () -> Bool = { true }) async throws -> [String: CGRect] {
            _ = await SnapshotWindow.frames(until: done, limit: 600)
            var last = SnapshotFrames.frames
            for _ in 0..<20 {
                try await Task.sleep(for: .milliseconds(300))
                if SnapshotFrames.frames == last { break }
                last = SnapshotFrames.frames
            }
            var frames: [String: CGRect] = [:]
            for (key, rect) in last {
                if let prefix, key.hasPrefix(prefix) {
                    frames[String(key.dropFirst(prefix.count))] = rect
                } else if !key.hasPrefix("placeholder-"), frames[key] == nil {
                    frames[key] = rect
                }
            }
            return frames
        }

        /// The contract's answer for the current year.
        private static func contractAnswer() throws -> String {
            let file = URL(filePath: #filePath)
                .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "contract/app/profile-stats/current.json")
            return try String(contentsOf: file, encoding: .utf8)
        }

        /// `host`'s page hung from the window's top in a viewport taller than
        /// the page, so every lazy block lays out.
        private static func showTall(_ host: Host, session: ProfileSession, model: AppModel, in pose: SnapshotWindow.Pose) throws -> UIWindow {
            SnapshotFrames.frames = [:]
            let view = page(host, session: session, model: model)
            return try SnapshotWindow.show(Color.clear.overlay(alignment: .top) { view.frame(height: 12000, alignment: .top) }, in: pose)
        }

        /// The loaded page's frames once `done` holds and they settle. A
        /// recorder reports when its frame or key changes, so frames are
        /// cleared only where everything records again: a new window, and a
        /// switch to a year still to read (its ghosts, then its marks).
        private static func marks(until done: () -> Bool) async throws -> [String: CGRect] {
            try await settled(prefix: nil, until: done)
        }

        private static func tileLabels() throws -> [String] {
            let answer = try #require(try JSONSerialization.jsonObject(with: Data(contractAnswer().utf8)) as? [String: Any])
            let glance = try #require(answer["glance"] as? [String: Any])
            let tiles = try #require(glance["tiles"] as? [[String: Any]])
            return tiles.compactMap { $0["label"] as? String }
        }

        /// A tile label's width on one line, as the tile draws it.
        private static func idealWidth(_ label: String) -> CGFloat {
            let host = UIHostingController(rootView: Text(label).kitFont(.meta).fixedSize())
            return host.sizeThatFits(in: CGSize(width: CGFloat.infinity, height: .infinity)).width
        }

        private static func dump(_ frames: [String: CGRect]) -> String {
            frames.filter { $0.key.hasPrefix("stats-") }
                .sorted { $0.value.minY < $1.value.minY }
                .map { "\($0.key)=\(Int($0.value.minY))+\(Int($0.value.height))" }
                .joined(separator: ",")
        }

        /// The captures side by side at a third of their size.
        private static func strip(_ images: [UIImage]) -> UIImage {
            let scale: CGFloat = 1.0 / 3
            guard let first = images.first else { return UIImage() }
            let size = CGSize(width: first.size.width * scale, height: first.size.height * scale)
            let format = UIGraphicsImageRendererFormat()
            format.scale = first.scale
            let bounds = CGSize(width: size.width * CGFloat(images.count) + CGFloat(images.count - 1) * 4, height: size.height)
            return UIGraphicsImageRenderer(size: bounds, format: format).image { context in
                UIColor.black.setFill()
                context.fill(CGRect(origin: .zero, size: bounds))
                for (index, image) in images.enumerated() {
                    image.draw(in: CGRect(origin: CGPoint(x: CGFloat(index) * (size.width + 4), y: 0), size: size))
                }
            }
        }

        private static func save(_ image: UIImage, _ name: String) throws {
            guard let folder = snapshotDir.map({ URL(filePath: $0) }), let png = image.pngData() else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try png.write(to: folder.appending(path: "\(name).png"))
        }
    }
}

/// What the year's place draws, from the session's state.
@MainActor
struct StatsYearSlotTests {
    @Test func aYearStillToComeIsItsGhostsNeverItsFailedState() {
        // A read in flight clears the failure as it starts: ghosts, and a
        // switch to a year still loading has its ghosts under the kept picker.
        #expect(ProfileStatsView.slot(hasYear: false, hasAnyYear: false, failed: false) == .ghosts)
        #expect(ProfileStatsView.slot(hasYear: false, hasAnyYear: true, failed: false) == .ghosts)
    }

    @Test func aFailureShowsUntilAnAnswerReplacesIt() {
        // Also while its Try again runs (`ProfileSession.retry`): busy.
        #expect(ProfileStatsView.slot(hasYear: false, hasAnyYear: false, failed: true) == .pageFailed)
        #expect(ProfileStatsView.slot(hasYear: false, hasAnyYear: true, failed: true) == .yearFailed)
        // A drawn year stays drawn whatever its refresh does.
        #expect(ProfileStatsView.slot(hasYear: true, hasAnyYear: true, failed: true) == .loaded)
    }
}

/// The Years panel's fold, the web's `visibleYears` and `shouldFold`.
struct StatsYearsFoldTests {
    @Test func theNewestFiveAndThePickedYearFoldOnlyPastThree() {
        let eight = Array((2019...2026).reversed())
        let whole = ProfileStatsYearsList.folded(eight, selected: 2026)
        #expect(!whole.hidden, "three left out never fold")
        #expect(whole.years == eight)
        let nine = Array((2018...2026).reversed())
        let folded = ProfileStatsYearsList.folded(nine, selected: 2026)
        #expect(folded.hidden)
        #expect(folded.years == [2026, 2025, 2024, 2023, 2022])
        let ten = Array((2017...2026).reversed())
        let picked = ProfileStatsYearsList.folded(ten, selected: 2017)
        #expect(picked.hidden)
        #expect(picked.years == [2026, 2025, 2024, 2023, 2022, 2017], "the picked year stays in view")
    }
}

/// The page's form follows its column (the web's `md`), and the week bars
/// keep a width at any column.
struct StatsColumnFormTests {
    @Test func theWideFormNeedsAWideWindowAndAColumnWithItsRoom() {
        #expect(ProfileStatsView.wideForm(windowWide: true, column: 885), "the profile's Stats tab open wide")
        #expect(!ProfileStatsView.wideForm(windowWide: true, column: 480), "beside the Library's sidebar")
        #expect(!ProfileStatsView.wideForm(windowWide: false, column: 885))
    }

    @Test func barsNeverLoseTheirWidth() {
        for width in stride(from: CGFloat(200), through: 1000, by: 10) {
            for nominal: CGFloat in [4, 10] {
                let gap = ProfileStatsGlanceSection.barGap(width: width, nominal: nominal)
                #expect(gap <= nominal)
                #expect((width - 52 * gap) / 53 >= 2 - 0.001, "\(width) pt: bars \((width - 52 * gap) / 53) pt")
            }
        }
        #expect(ProfileStatsGlanceSection.barGap(width: 885, nominal: 10) == 10, "a column with room keeps the form's gap")
    }
}
