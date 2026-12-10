import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A sheet's entrance, sampled every frame from the moment it's asked
    /// for: the presented view's height (its model frame, the height UIKit
    /// is animating to) must take one value, so the sheet rises once from
    /// the bottom edge to its final height and never re-targets on the way
    /// (the synopsis sheet did: .medium until its text measured itself). Only
    /// held tall is a UIKit presentation: closed these are bottom cards (their
    /// height: `ClosedBottomCardTests`), open wide panels. The samples go to
    /// `sheet-entrance-<sheet>-<series>-tall.json`, the open sheet to
    /// `sheet-<sheet>-<series>-tall.png`. Needs `SNAPSHOT_DIR`.
    @MainActor
    struct SheetEntranceTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private struct Sample: Encodable {
            let time: Double
            let height: Double
            /// The sheet's top on screen, in-flight animation included.
            let shownTop: Double
        }

        @Test(.enabled(if: folder != nil))
        func theSynopsisRisesOnceToOneHeight() async throws {
            try await entrance(of: .storyline, named: "synopsis")
        }

        /// The Remote starts from an estimate, then measures its keys: the
        /// two agree, so it rises once too (7 Dec: 340 in every case).
        @Test(.enabled(if: folder != nil))
        func theRemoteRisesOnceToOneHeight() async throws {
            try await entrance(of: .remote, named: "remote")
        }

        /// The cause, kept as a record: the sheet without the page's measure
        /// (`column: nil`, the route before 7 Dec) asks for .medium, then its
        /// measured height: its frames, written to
        /// `sheet-entrance-synopsis-unmeasured.json` for comparison.
        @Test(.enabled(if: folder != nil))
        func theUnmeasuredSynopsisRetargets() async throws {
            let folder = try Self.output()
            let series = try JSONDecoder().decode(Series.self, from: Data(DemoRecordedSeries.stick.utf8))
            let root = Color.black.sheet(isPresented: .constant(true)) {
                SynopsisSheet(series: series, column: nil) {}
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            let samples = try await Self.sample(window, for: .seconds(3))
            try JSONEncoder().encode(samples).write(to: folder.appending(path: "sheet-entrance-synopsis-unmeasured.json"))
        }

        private func entrance(of sheet: SeriesSheet, named name: String) async throws {
            let folder = try Self.output()
            let cases: [(name: String, id: Int, answer: String)] = [
                ("stick", DemoRecordedSeries.stickID, DemoRecordedSeries.stick),
                ("nocturne", DemoRecordedSeries.nocturneID, DemoRecordedSeries.nocturne),
                ("southpark", DemoRecordedSeries.southParkID, DemoRecordedSeries.southPark),
            ]
            for series in cases {
                await SnapshotArtwork.recorded(series.answer)
                for pose in [SnapshotWindow.tall] {
                    let root = NavigationStack {
                        SeriesScreen(id: series.id).toolbarVisibility(.hidden, for: .navigationBar)
                    }
                    .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: sheet))
                    .environment(DemoServices.model(.signedOut))
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    let samples = try await Self.sample(window, for: .seconds(4))
                    let label = "\(name)-\(series.name)-\(pose.name)"
                    try JSONEncoder().encode(samples).write(to: folder.appending(path: "sheet-entrance-\(label).json"))
                    try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "sheet-\(label).png"))
                    let heights = Set(samples.map { ($0.height * 2).rounded() / 2 })
                    #expect(!samples.isEmpty, "the \(label) sheet never presented")
                    #expect(heights.count == 1, "the \(label) sheet changed height while it rose: \(heights.sorted())")
                    let tops = samples.map(\.shownTop)
                    let rises = zip(tops, tops.dropFirst()).allSatisfy { $1 <= $0 + 0.5 }
                    #expect(rises, "the \(label) sheet moved down on its way up")
                }
            }
        }

        private static func output() throws -> URL {
            let folder = URL(filePath: try #require(folder))
            try FileManager.default.createDirectory(at: folder.appending(path: "logs"), withIntermediateDirectories: true)
            return folder
        }

        /// The presented sheet's model height and on-screen top, each frame,
        /// from its first appearance.
        private static func sample(_ window: UIWindow, for duration: Duration) async throws -> [Sample] {
            let clock = ContinuousClock()
            let end = clock.now + duration
            var start: ContinuousClock.Instant?
            var samples: [Sample] = []
            while clock.now < end {
                // From the frame the sheet is on screen: `present` sets
                // `presentedViewController` at once, but the transition adds
                // its view to the window a pass later, unplaced (0 × 0 at the
                // origin) until then, which no eye sees. Read without loading
                // it (`viewIfLoaded`): `view` would load it ahead of UIKit. A
                // view in the window at the wrong height still counts.
                if let sheet = presented(in: window), let view = sheet.viewIfLoaded, view.window != nil {
                    let begun = start ?? clock.now
                    start = begun
                    let model = view.convert(view.bounds, to: window)
                    // On screen: the presentation layers, so the animation
                    // the eye sees (the model frame is already the end).
                    let layer = view.layer.presentation() ?? view.layer
                    let shown = layer.convert(layer.bounds, to: window.layer.presentation() ?? window.layer)
                    let elapsed = (clock.now - begun) / .seconds(1)
                    samples.append(Sample(time: elapsed, height: model.height, shownTop: shown.minY))
                }
                try await Task.sleep(for: .milliseconds(16))
            }
            return samples
        }

        private static func presented(in window: UIWindow) -> UIViewController? {
            var top = window.rootViewController?.presentedViewController
            while let next = top?.presentedViewController { top = next }
            return top
        }
    }
}
