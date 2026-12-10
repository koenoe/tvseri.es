import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The profile open wide at the two widths a page gets: the Library's
    /// detail column beside its panel, and the whole window (the panel hidden,
    /// a member's page from Search). Each pair of lanes sits side by side only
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
            let root = LibraryRoot(navigation: LibraryNavigation(selection: .profile)).environment(model)
            let lanes = try await render(root, name: "profile-wide-library", expecting: ["tail-leading", "tail-trailing"])

            // The detail column is narrower than two lanes: everything stacks.
            let pick = try #require(lanes["tail-leading"])
            let year = try #require(lanes["tail-trailing"])
            #expect(year.minY > pick.maxY)
            #expect(abs(year.minX - pick.minX) < 1)
            #expect(abs(year.width - pick.width) < 1)
        }

        @Test func ownProfileAcrossTheWholeWindowSplitsAtTheFold() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let presenter = ProfilePresenter(session: ProfileSession(username: "alex"))
            let root = NavigationStack { LibraryProfilePage(session: presenter.session) }
                .profilePresenter(presenter)
                .environment(LibraryNavigation(selection: .profile))
                .environment(model)
            let lanes = try await render(root, name: "profile-wide-full", expecting: ["tail-leading", "tail-trailing"])

            let pick = try #require(lanes["tail-leading"])
            let year = try #require(lanes["tail-trailing"])
            #expect(abs(year.minY - pick.minY) < 1)
            #expect(year.minX > pick.maxX)
        }

        @Test func memberProfileInTheLibraryDetailColumnStacksItsLanes() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let root = LibraryRoot(navigation: LibraryNavigation(selection: .member("mara"))).environment(model)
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
            let root = NavigationStack {
                MemberProfileScreen(username: "mara")
                    .seriesNavigation()
                    .memberNavigation(path: .constant(NavigationPath()))
            }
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
            let png = try #require(SnapshotWindow.draw(window).pngData())
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try png.write(to: folder.appending(path: "\(name).png"))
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

        @Test func everyLaneTheAnswerCarriesIsDrawn() async throws {
            let overview: ProfileOverview = ProfilePlaceholders.decode(DemoProfileData.overviewOwner)
            let owner = try #require(overview.owner)
            #expect(owner.almostDone != nil && owner.seasonLedger != nil && owner.paused != nil)
            #expect(owner.outNow != nil && owner.catchingUp != nil && owner.comingUp != nil && owner.circle != nil)
            try await draw(owner, loading: false, name: "owner-lanes")
        }

        @Test func theGhostDrawsEveryLane() async throws {
            let owner = try #require(ProfileOverview.placeholder(owner: true).owner)
            try await draw(owner, loading: true, name: "owner-lanes-ghost")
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
                // Stacked, a lane takes the page's column, which closed is
                // the minimum itself; side by side, each keeps the minimum.
                var column = pose.size.width - pose.bar - 2 * Spacing.page
                var edge = pose.size.width - pose.bar - Spacing.page
                if let scroll = SnapshotWindow.primaryScroll(in: window) {
                    column = scroll.bounds.width - 2 * Spacing.page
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
                for lane in Self.lanes {
                    let frame = drawn[lane]
                    #expect(frame != nil, "\(pose.name): \(lane) isn't drawn")
                    if let frame, lane != "circle" {
                        #expect(frame.width >= min(ProfileLane.minimumWidth, column) - 1, "\(pose.name): \(lane) is \(frame.width) pt wide")
                        #expect(frame.maxX <= edge + 1, "\(pose.name): \(lane) runs to \(frame.maxX)")
                    }
                }
            }
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            let png = try #require(SnapshotWindow.draw(window).pngData())
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try png.write(to: folder.appending(path: "\(name).png"))
        }
    }
}
