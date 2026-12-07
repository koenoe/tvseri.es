import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The hero's first screen for the web-vs-app pairs (the Seen-before
    /// card, the progress line, the rating and circles) on production's
    /// recorded answers: Stick and South Park on bright art, Nocturne on
    /// dark, per Duo pose (`hero-<series>-<pose>.png`). Then the card's
    /// material candidates held tall over both kinds of art, with the bare
    /// art they're scored on and Reduce Transparency's solid look
    /// (`prompt-look-<look>-<series>.png`). Writes to `SNAPSHOT_DIR`;
    /// skipped without it.
    @MainActor
    struct HeroPairSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private static let series: [(name: String, id: Int, answer: String)] = [
            ("stick", DemoRecordedSeries.stickID, DemoRecordedSeries.stick),
            ("nocturne", DemoRecordedSeries.nocturneID, DemoRecordedSeries.nocturne),
            ("southpark", DemoRecordedSeries.southParkID, DemoRecordedSeries.southPark),
        ]

        @Test(.enabled(if: folder != nil))
        func theHeroPerPose() async throws {
            let folder = try Self.output()
            for series in Self.series {
                await SnapshotArtwork.recorded(series.answer)
                for pose in SnapshotWindow.all {
                    try Data().write(to: folder.appending(path: "logs/started-hero-\(series.name)-\(pose.name)"))
                    let image = try await Self.render(series.id, in: pose, look: .automatic)
                    try #require(image.pngData()).write(to: folder.appending(path: "hero-\(series.name)-\(pose.name).png"))
                }
            }
        }

        @Test(.enabled(if: folder != nil))
        func theCardsMaterialCandidates() async throws {
            let folder = try Self.output()
            let looks: [(name: String, look: PanelGlass.Look)] = [
                ("chosen", .automatic), ("plain", .plainMaterial), ("light", .lightMaterial), ("bare", .none), ("solid", .solid),
            ]
            for series in Self.series where series.name != "stick" {
                await SnapshotArtwork.recorded(series.answer)
                for look in looks {
                    let image = try await Self.render(series.id, in: SnapshotWindow.tall, look: look.look)
                    try #require(image.pngData()).write(to: folder.appending(path: "prompt-look-\(look.name)-\(series.name).png"))
                }
            }
        }

        private static func output() throws -> URL {
            let folder = URL(filePath: try #require(folder))
            try FileManager.default.createDirectory(at: folder.appending(path: "logs"), withIntermediateDirectories: true)
            return folder
        }

        /// The series page signed out, its first screen once the pictures
        /// have faded in. A fresh page each time, so no dismissal carries.
        private static func render(_ id: Int, in pose: SnapshotWindow.Pose, look: PanelGlass.Look) async throws -> UIImage {
            UserDefaults.standard.removeObject(forKey: "promptDismissed")
            let root = NavigationStack {
                SeriesScreen(id: id).toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(\.panelGlassLook, look)
            .environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1500))
            return SnapshotWindow.draw(window)
        }
    }
}
