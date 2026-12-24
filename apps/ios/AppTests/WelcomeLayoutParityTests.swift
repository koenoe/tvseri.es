import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What the welcome draws before its words land takes the room the words
    /// will: a ghost poster tile is the real tile's box, with the subline's
    /// line where its grid's tiles carry one (a caption of one line spaced 6
    /// jumped to the real title and subline spaced 8/10 as the suggestions
    /// landed), and the top row holds `Later` whole at the accessibility
    /// sizes (a fixed 44 cut it).
    @MainActor
    struct WelcomeLayoutParityTests {
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func theGhostTileTakesTheRealTilesBox(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            let width: CGFloat = 96
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(
                HStack(alignment: .top, spacing: Spacing.s12) {
                    WelcomePosterGhost(subline: true)
                        .frame(width: width)
                        .recordsSnapshotFrame("parity-ghost-subline")
                    WelcomePosterGhost(subline: false)
                        .frame(width: width)
                        .recordsSnapshotFrame("parity-ghost-plain")
                    tile(.tulsaKing())
                        .frame(width: width)
                        .recordsSnapshotFrame("parity-subline")
                    tile(Self.withoutSubline)
                        .frame(width: width)
                        .recordsSnapshotFrame("parity-plain")
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["parity-plain"] })

            let frames = try ["parity-ghost-subline", "parity-ghost-plain", "parity-subline", "parity-plain"].map { name in
                try #require(SnapshotFrames.frames[name], "\(pose.name): no \(name)")
            }
            let (ghostSubline, ghostPlain, subline, plain) = (frames[0], frames[1], frames[2], frames[3])
            #expect(ghostPlain.height > width, "\(pose.name): the ghost has no poster (\(ghostPlain.height))")
            #expect(subline.height > plain.height, "\(pose.name): the subline drew nothing")
            #expect(abs(ghostSubline.height - subline.height) <= 0.5, "\(pose.name): ghost \(ghostSubline.height) vs a tile with a subline \(subline.height)")
            #expect(abs(ghostPlain.height - plain.height) <= 0.5, "\(pose.name): ghost \(ghostPlain.height) vs a tile without one \(plain.height)")
        }

        /// The ghosts draw a subline where the list's tiles carry one (the
        /// suggestions contracts): the service on the lists that read the
        /// member's, none on Top rated and Trending.
        @Test func theGhostsDrawASublineWhereTheListsTilesCarryOne() {
            #expect(WelcomeList.watching.readsServices)
            #expect(WelcomeList.onYourServices.readsServices)
            #expect(!WelcomeList.topRated.readsServices)
            #expect(!WelcomeList.trending.readsServices)
        }

        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func theTopRowHoldsLaterAtAnAccessibilitySize(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let typeSize = DynamicTypeSize.accessibility3
            let window = try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: .services, model: model), onClose: {})
                    .environment(model)
                    .environment(\.dynamicTypeSize, typeSize),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let title = "Which services do you use?"
            let found = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == title } != nil }, limit: 300)
            try #require(found, "\(pose.name): the services step never showed")
            await SnapshotWindow.settle()

            let later = try #require(AccessibilityTree.first(in: window) { $0 == "Set up later" }, "\(pose.name): no Set up later")
            let laterFrame = AccessibilityTree.frame(of: later, in: window)
            // Its line and padding fit: nothing of the label is cut.
            let line = max(KitFont.bodySm.lineBox(wide: false, typeSize: typeSize), KitFont.bodySm.lineBox(wide: true, typeSize: typeSize))
            #expect(laterFrame.height >= line + Spacing.s12 - 0.5, "\(pose.name): Set up later is \(laterFrame.height) tall, its line \(line)")
            #expect(laterFrame.height > SheetClose.diameter, "\(pose.name): Set up later kept 44 at \(typeSize)")
            // The row keeps its line and grows down.
            let safeTop = window.rootViewController?.view.safeAreaInsets.top ?? 0
            let top = WelcomeTopChrome.top(pose: Pose(pose.size), windowSafeTop: safeTop, cameraLine: nil)
            #expect(abs(laterFrame.minY - top) < 1, "\(pose.name): the row moved: Set up later at \(laterFrame.minY), its line at \(top)")
            // The step starts below it, not under it.
            let heading = try #require(AccessibilityTree.first(in: window) { $0 == title })
            let headingFrame = AccessibilityTree.frame(of: heading, in: window)
            #expect(headingFrame.minY >= laterFrame.maxY, "\(pose.name): the heading (\(headingFrame.minY)) runs under the row (\(laterFrame.maxY))")

            SnapshotPNG.save(window, as: "welcome-top-row-ax3-\(pose.name)")
        }

        private func tile(_ tile: WelcomeTile) -> WelcomePosterTile {
            WelcomePosterTile(
                tile: tile,
                mode: .watching,
                standing: .unpicked,
                answerLabel: "",
                seasonsLabel: "",
                onTap: {},
                onSeasons: {}
            )
        }

        private static let withoutSubline = WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seriesId: 95396,
            state: nil,
            subline: nil,
            title: "Severance"
        )
    }
}
