import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Watched is history (owner decision 16 Dec 2026): the series card's
    /// stops, through the welcome's own host, opened on Watched.
    @MainActor
    struct WelcomeCardStopWindowTests {
        /// Nocturne: one season, as the demo records it, and as its tile
        /// counts it.
        static let oneSeason = WelcomeTile(
            backdropColor: nil,
            poster: nil,
            premiere: nil,
            seasons: 1,
            seriesId: DemoRecordedSeries.nocturneID,
            slug: "nocturne",
            state: nil,
            subline: nil,
            title: "Nocturne"
        )

        /// Tulsa King on Watched, its tile counting its four seasons.
        static let fourSeasons = WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seasons: 4,
            seriesId: 153312,
            slug: "tulsa-king",
            state: nil,
            subline: "Paramount+",
            title: "Tulsa King"
        )

        /// On Watched a series of one season stops part way: beside All of
        /// it, "Stopped part way…" opens the episode picker, as "I'm up to…"
        /// does on Watching, and the note says where it goes.
        @Test(arguments: ["closed", "tall"])
        func aOneSeasonSeriesStopsPartWayOnWatched(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let (window, run) = try await Self.show(in: pose, part: .watched, tile: Self.oneSeason)
            defer { Self.hide(window) }
            let welcome = try #require(run.session.welcome)
            let words = welcome.watched

            #expect(await SnapshotWindow.frames(until: { Self.mounted("welcome-card-series") }, limit: 600), "\(poseName): the series page never showed")
            let all = try #require(await Self.control(in: window, on: "welcome-card-series") { $0.hasPrefix(words.allOfIt) }, "\(poseName): no \(words.allOfIt)")
            let partWay = try #require(await Self.control(in: window, on: "welcome-card-series") { $0.hasPrefix(words.stoppedPartWay) }, "\(poseName): no \(words.stoppedPartWay)")
            #expect(await Self.control(in: window, on: "welcome-card-series") { $0 == words.stopNote } != nil, "\(poseName): no stop note")
            let allFrame = AccessibilityTree.frame(of: all, in: window)
            let partFrame = AccessibilityTree.frame(of: partWay, in: window)
            #expect(abs(allFrame.midY - partFrame.midY) < 0.5, "\(poseName): the answers wrap (\(allFrame) and \(partFrame))")
            #expect(partFrame.height >= 44 - 0.5, "\(poseName): \(words.stoppedPartWay) is \(partFrame.height) pt tall")
            Self.snapshot(window, "welcome-card-stop-one-\(poseName)")

            #expect(partWay.accessibilityActivate(), "\(poseName): \(words.stoppedPartWay) didn't take the press")
            #expect(await Self.landsOn("welcome-card-picker"), "\(poseName): the picker never showed")
            let episodes = welcome.watching.upTo.title
            #expect(await Self.control(in: window, on: "welcome-card-picker") { $0 == episodes } != nil, "\(poseName): the picker isn't the episodes'")
            #expect(await Self.control(in: window, on: "welcome-card-picker") { $0 == words.seasonNote } == nil, "\(poseName): the picker is the seasons'")
        }

        /// A series of four seasons: All of it and "Stopped after S1"…"S3",
        /// the note under them, the row wrapped inside the card on the
        /// closed Duo, and the answers' block the same height from the
        /// first frame (the tile's count) to the series landed.
        @Test(arguments: ["closed", "tall"])
        func aSeriesOfSeasonsOffersItsStopsOnWatched(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let (window, run) = try await Self.show(in: pose, part: .watched, tile: Self.fourSeasons)
            defer { Self.hide(window) }
            let welcome = try #require(run.session.welcome)
            let words = welcome.watched

            var heights: [CGFloat] = []
            await SnapshotWindow.frames(untilStill: {
                let height = SnapshotFrames.frames["welcome-card-answers"]?.height ?? 0
                if height > 0 { heights.append((height * 2).rounded() / 2) }
                return height
            }, quiet: 90)
            #expect(Set(heights).count <= 1, "\(poseName): the answers changed height \(heights)")

            let stops = (1 ... 3).map { welcome.stoppedAfter(season: $0) }
            #expect(stops == ["Stopped after S1", "Stopped after S2", "Stopped after S3"])
            var frames: [CGRect] = []
            for label in [words.allOfIt] + stops {
                let control = try #require(await Self.control(in: window, on: "welcome-card-series") { $0.hasPrefix(label) }, "\(poseName): no \(label)")
                frames.append(AccessibilityTree.frame(of: control, in: window))
            }
            #expect(AccessibilityTree.elements(in: window) { $0.hasPrefix(words.stoppedPartWay) }.isEmpty, "\(poseName): \(words.stoppedPartWay) beside the stops")
            let note = try #require(await Self.control(in: window, on: "welcome-card-series") { $0 == words.stopNote }, "\(poseName): no stop note")
            let noteFrame = AccessibilityTree.frame(of: note, in: window)
            let card = try #require(SnapshotFrames.frames["welcome-card-series"])
            for (index, frame) in frames.enumerated() {
                #expect(frame.minX >= card.minX - 0.5 && frame.maxX <= card.maxX + 0.5, "\(poseName): answer \(index) runs out of the card (\(frame), \(card))")
                #expect(frame.maxY <= noteFrame.minY + 0.5, "\(poseName): answer \(index) under the note")
                for other in frames[(index + 1)...] {
                    #expect(!frame.insetBy(dx: 0.5, dy: 0.5).intersects(other), "\(poseName): answers overlap (\(frame), \(other))")
                }
            }
            Self.snapshot(window, "welcome-card-stops-\(poseName)")
        }

        private static func snapshot(_ window: UIWindow, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "\(name).png"))
        }

        // MARK: Helpers

        private static func show(in pose: SnapshotWindow.Pose, part: SetupPart, tile: WelcomeTile) async throws -> (UIWindow, WelcomeRun) {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let run = WelcomeRun(at: part, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
            #expect(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600), "\(pose.name): the welcome never loaded")
            await SnapshotWindow.settle()
            SnapshotFrames.clearMounted()
            for name in ["welcome-card-series", "welcome-card-picker", "welcome-card-answers"] {
                SnapshotFrames.frames[name] = nil
            }
            run.cardPresenter.open(WelcomeCardOverlay(part: part, tile: tile))
            return (window, run)
        }

        private static func hide(_ window: UIWindow) {
            window.rootViewController?.dismiss(animated: false)
            window.isHidden = true
        }

        private static func mounted(_ name: String) -> Bool {
            (SnapshotFrames.mounted[name] ?? 0) > 0
        }

        /// The control labelled so inside `page`: the cover's own controls,
        /// under the card, can share a label.
        private static func control(in window: UIWindow, on page: String, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                guard let area = SnapshotFrames.frames[page] else { return false }
                found = AccessibilityTree.elements(in: window, where: matches).first {
                    AccessibilityTree.frame(of: $0, in: window).intersects(area)
                }
                return found != nil
            }, limit: 300)
            return found
        }

        private static func landsOn(_ page: String) async -> Bool {
            await SnapshotWindow.frames(until: { mounted(page) && !mounted(page == "welcome-card-picker" ? "welcome-card-series" : "welcome-card-picker") }, limit: 300)
        }
    }
}
