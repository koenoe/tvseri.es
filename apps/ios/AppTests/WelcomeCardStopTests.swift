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
            state: nil,
            subline: nil,
            title: "Nocturne"
        )

        /// On Watched a series of one season stops part way: beside All of
        /// it, "Stopped part way…" opens the episode picker, as "I'm up to…"
        /// does on Watching.
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.tall])
        func aOneSeasonSeriesStopsPartWayOnWatched(_ pose: SnapshotWindow.Pose) async throws {
            let stage = try await WelcomeWindow(at: .watched, in: pose)
            defer { stage.hide() }
            stage.openCard(.watched, tile: Self.oneSeason)
            let window = stage.window
            let welcome = try #require(stage.run.session.welcome)
            let words = welcome.watched

            #expect(await SnapshotWindow.frames(until: { WelcomeWindow.mounted("welcome-card-series") }, limit: 600), "\(pose.name): the series page never showed")
            let all = try #require(await stage.control(on: "welcome-card-series") { $0.hasPrefix(words.allOfIt) }, "\(pose.name): no \(words.allOfIt)")
            let partWay = try #require(await stage.control(on: "welcome-card-series") { $0.hasPrefix(words.stoppedPartWay) }, "\(pose.name): no \(words.stoppedPartWay)")
            let allFrame = AccessibilityTree.frame(of: all, in: window)
            let partFrame = AccessibilityTree.frame(of: partWay, in: window)
            #expect(abs(allFrame.midY - partFrame.midY) < 0.5, "\(pose.name): the answers wrap (\(allFrame) and \(partFrame))")
            #expect(partFrame.height >= 44 - 0.5, "\(pose.name): \(words.stoppedPartWay) is \(partFrame.height) pt tall")
            SnapshotPNG.save(window, as: "welcome-card-stop-one-\(pose.name)")

            #expect(partWay.accessibilityActivate(), "\(pose.name): \(words.stoppedPartWay) didn't take the press")
            #expect(await Self.landsOn("welcome-card-picker"), "\(pose.name): the picker never showed")
            let episodes = welcome.watching.upTo.title
            #expect(await stage.control(on: "welcome-card-picker") { $0 == episodes } != nil, "\(pose.name): the picker isn't the episodes'")
            #expect(await stage.control(on: "welcome-card-picker") { $0 == words.seasonNote } == nil, "\(pose.name): the picker is the seasons'")
        }

        /// A series of four seasons: All of it and "Stopped after S1"…"S3",
        /// the row wrapped inside the card on the
        /// closed Duo, and the answers' block the same height from the
        /// first frame (the tile's count) to the series landed.
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.tall])
        func aSeriesOfSeasonsOffersItsStopsOnWatched(_ pose: SnapshotWindow.Pose) async throws {
            let stage = try await WelcomeWindow(at: .watched, in: pose)
            defer { stage.hide() }
            stage.openCard(.watched, tile: .tulsaKing(seasons: 4))
            let window = stage.window
            let welcome = try #require(stage.run.session.welcome)
            let words = welcome.watched

            var heights: [CGFloat] = []
            await SnapshotWindow.frames(untilStill: {
                let height = SnapshotFrames.frames["welcome-card-answers"]?.height ?? 0
                if height > 0 { heights.append((height * 2).rounded() / 2) }
                return height
            }, quiet: 90)
            #expect(Set(heights).count <= 1, "\(pose.name): the answers changed height \(heights)")

            let stops = (1 ... 3).map { welcome.stoppedAfter(season: $0) }
            #expect(stops == ["Stopped after S1", "Stopped after S2", "Stopped after S3"])
            var frames: [CGRect] = []
            for label in [words.allOfIt] + stops {
                let control = try #require(await stage.control(on: "welcome-card-series") { $0.hasPrefix(label) }, "\(pose.name): no \(label)")
                frames.append(AccessibilityTree.frame(of: control, in: window))
            }
            #expect(AccessibilityTree.elements(in: window) { $0.hasPrefix(words.stoppedPartWay) }.isEmpty, "\(pose.name): \(words.stoppedPartWay) beside the stops")
            let card = try #require(SnapshotFrames.frames["welcome-card-series"])
            for (index, frame) in frames.enumerated() {
                #expect(frame.minX >= card.minX - 0.5 && frame.maxX <= card.maxX + 0.5, "\(pose.name): answer \(index) runs out of the card (\(frame), \(card))")
                for other in frames[(index + 1)...] {
                    #expect(!frame.insetBy(dx: 0.5, dy: 0.5).intersects(other), "\(pose.name): answers overlap (\(frame), \(other))")
                }
            }
            SnapshotPNG.save(window, as: "welcome-card-stops-\(pose.name)")
        }

        // MARK: Helpers

        private static func landsOn(_ page: String) async -> Bool {
            await SnapshotWindow.frames(until: { WelcomeWindow.mounted(page) && !WelcomeWindow.mounted(page == "welcome-card-picker" ? "welcome-card-series" : "welcome-card-picker") }, limit: 300)
        }
    }
}
