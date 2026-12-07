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
    /// (the synopsis sheet did: .medium until its text measured itself). The
    /// samples go to `sheet-entrance-<sheet>-<series>-<pose>.json`, the open
    /// sheet to `sheet-<sheet>-<series>-<pose>.png`. Also a probe of the
    /// system's fitted sizing on an iPhone sheet. Needs `SNAPSHOT_DIR`.
    @MainActor
    struct SheetEntranceTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        private struct Sample: Encodable {
            let time: Double
            let height: Double
            let presentedY: Double
        }

        @Test(.enabled(if: folder != nil))
        func theSynopsisRisesOnceToOneHeight() async throws {
            try await entrance(of: .storyline, named: "synopsis", asserted: true)
        }

        /// The Remote starts from an estimate and then measures its keys:
        /// recorded for the report, not asserted (yet).
        @Test(.enabled(if: folder != nil))
        func theRemotesEntrance() async throws {
            try await entrance(of: .remote, named: "remote", asserted: false)
        }

        private func entrance(of sheet: SeriesSheet, named name: String, asserted: Bool) async throws {
            let folder = try Self.output()
            let cases: [(name: String, id: Int, answer: String)] = [
                ("stick", DemoRecordedSeries.stickID, DemoRecordedSeries.stick),
                ("southpark", DemoRecordedSeries.southParkID, DemoRecordedSeries.southPark),
            ]
            // Open wide the Remote is the bar's popover, which a snapshot
            // window can't anchor.
            let poses = sheet == .remote ? [SnapshotWindow.closed, SnapshotWindow.tall] : SnapshotWindow.all
            for series in cases {
                await SnapshotArtwork.recorded(series.answer)
                for pose in poses {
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
                    if asserted {
                        #expect(heights.count == 1, "the \(label) sheet changed height while it rose: \(heights.sorted())")
                    }
                }
            }
        }

        /// Whether `.presentationSizing(.form.fitted(...))` sizes an iPhone
        /// sheet to two lines of text: the sheet's height against half the
        /// window, written to `sheet-fitted-probe.json`. Recorded, not
        /// asserted: it decides nothing on its own.
        @Test(.enabled(if: folder != nil))
        func fittedSizingOnAnIPhoneSheet() async throws {
            let folder = try Self.output()
            let root = Color.black.sheet(isPresented: .constant(true)) {
                Text(verbatim: "Two short lines of informational text, fitted vertically to their content.")
                    .padding(24)
                    .presentationSizing(.form.fitted(horizontal: false, vertical: true))
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let samples = try await Self.sample(window, for: .seconds(2))
            try JSONEncoder().encode(samples).write(to: folder.appending(path: "sheet-fitted-probe.json"))
            try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "sheet-fitted-probe.png"))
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
                if let sheet = presented(in: window), let view = sheet.view {
                    let begun = start ?? clock.now
                    start = begun
                    let model = view.convert(view.bounds, to: window)
                    let shown = view.layer.presentation()?.frame ?? view.frame
                    let elapsed = (clock.now - begun) / .seconds(1)
                    samples.append(Sample(time: elapsed, height: model.height, presentedY: shown.minY))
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
