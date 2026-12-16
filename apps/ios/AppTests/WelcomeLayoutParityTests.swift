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
        @Test(arguments: ["closed", "wide"])
        func theGhostTileTakesTheRealTilesBox(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            let width: CGFloat = 96
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(
                HStack(alignment: .top, spacing: Spacing.s12) {
                    WelcomePosterGhost(subline: true)
                        .frame(width: width)
                        .recordsSnapshotFrame("parity-ghost-subline")
                    WelcomePosterGhost(subline: false)
                        .frame(width: width)
                        .recordsSnapshotFrame("parity-ghost-plain")
                    tile(Self.withSubline)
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
                try #require(SnapshotFrames.frames[name], "\(poseName): no \(name)")
            }
            let (ghostSubline, ghostPlain, subline, plain) = (frames[0], frames[1], frames[2], frames[3])
            #expect(ghostPlain.height > width, "\(poseName): the ghost has no poster (\(ghostPlain.height))")
            #expect(subline.height > plain.height, "\(poseName): the subline drew nothing")
            #expect(abs(ghostSubline.height - subline.height) <= 0.5, "\(poseName): ghost \(ghostSubline.height) vs a tile with a subline \(subline.height)")
            #expect(abs(ghostPlain.height - plain.height) <= 0.5, "\(poseName): ghost \(ghostPlain.height) vs a tile without one \(plain.height)")
        }

        /// The ghosts draw a subline where the list's tiles carry one (the
        /// suggestions contracts): the service on the lists that read the
        /// member's, the year on a search, none on Top rated and Trending.
        @Test func theGhostsDrawASublineWhereTheListsTilesCarryOne() {
            #expect(WelcomeLayout.posterSubline(.watching))
            #expect(WelcomeLayout.posterSubline(.onYourServices))
            #expect(!WelcomeLayout.posterSubline(.topRated))
            #expect(!WelcomeLayout.posterSubline(.trending))
            #expect(WelcomeLayout.searchSubline)
        }

        @Test(arguments: ["closed", "wide"])
        func theTopRowHoldsLaterAtAnAccessibilitySize(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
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
            try #require(found, "\(poseName): the services step never showed")
            await SnapshotWindow.settle()

            let later = try #require(AccessibilityTree.first(in: window) { $0 == "Set up later" }, "\(poseName): no Set up later")
            let laterFrame = AccessibilityTree.frame(of: later, in: window)
            // Its line and padding fit: nothing of the label is cut.
            let line = max(KitFont.bodySm.lineBox(wide: false, typeSize: typeSize), KitFont.bodySm.lineBox(wide: true, typeSize: typeSize))
            #expect(laterFrame.height >= line + Spacing.s12 - 0.5, "\(poseName): Set up later is \(laterFrame.height) tall, its line \(line)")
            #expect(laterFrame.height > SheetClose.diameter, "\(poseName): Set up later kept 44 at \(typeSize)")
            // The row keeps its line and grows down.
            let safeTop = window.rootViewController?.view.safeAreaInsets.top ?? 0
            let top = WelcomeTopChrome.top(pose: Pose(pose.size), windowSafeTop: safeTop, cameraLine: nil)
            #expect(abs(laterFrame.minY - top) < 1, "\(poseName): the row moved: Set up later at \(laterFrame.minY), its line at \(top)")
            // The step starts below it, not under it.
            let heading = try #require(AccessibilityTree.first(in: window) { $0 == title })
            let headingFrame = AccessibilityTree.frame(of: heading, in: window)
            #expect(headingFrame.minY >= laterFrame.maxY, "\(poseName): the heading (\(headingFrame.minY)) runs under the row (\(laterFrame.maxY))")

            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(
                    SnapshotWindow.draw(window),
                    to: URL(filePath: folder).appending(path: "welcome-top-row-ax3-\(poseName).png")
                )
            }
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

        private static let withSubline = WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seriesId: 153312,
            slug: "tulsa-king",
            state: nil,
            subline: "Paramount+",
            title: "Tulsa King"
        )

        private static let withoutSubline = WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seriesId: 95396,
            slug: "severance",
            state: nil,
            subline: nil,
            title: "Severance"
        )
    }
}
