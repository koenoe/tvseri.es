import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The hero's first screen for the web-vs-app pairs (the Seen-before
    /// card, the progress line, the rating and circles) on production's
    /// recorded answers: Stick and South Park on bright art, Nocturne on
    /// dark, per Duo pose (`hero-<series>-<pose>.png`). Then the card held
    /// tall under Reduce Transparency's solid look
    /// (`prompt-solid-<series>.png`). Writes to `SNAPSHOT_DIR`;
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
        func theCardUnderReduceTransparency() async throws {
            let folder = try Self.output()
            for series in Self.series where series.name != "stick" {
                await SnapshotArtwork.recorded(series.answer)
                let image = try await Self.render(series.id, in: SnapshotWindow.tall, look: .solid)
                try #require(image.pngData()).write(to: folder.appending(path: "prompt-solid-\(series.name).png"))
            }
        }

        /// The card with a long series name (the name cut, "Seen" and
        /// "before?" kept) at the default text size and at AX3 (the answers
        /// stacked), and the rating beside the circles at AX3, closed:
        /// `prompt-long-ax.png`.
        @Test(.enabled(if: folder != nil))
        func theCardWithALongNameAndLargeText() async throws {
            let folder = try Self.output()
            let title = "The Extraordinarily Long-Named Chronicles of Everything"
            let prompt = try JSONDecoder().decode(Series.Prompt.self, from: Data(##"{"finished":"Finished it all","label":"Where are you in this series?","notNow":"Not now","starting":"Just starting","upTo":"I’m up to…","question":"Seen \##(title) before?"}"##.utf8))
            let rating = try JSONDecoder().decode(Series.IMDb.Rating.self, from: Data(#"{"value":"7.2","votes":"20.3K"}"#.utf8))
            let root = ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    SeenBeforePrompt(seriesID: 1, title: title, prompt: prompt)
                    Group {
                        SeenBeforePrompt(seriesID: 2, title: title, prompt: prompt)
                        HStack(spacing: Spacing.s16) {
                            IMDbRating(imdb: Series.IMDb(rating: rating, url: nil))
                            Spacer(minLength: 0)
                            HeroCircles()
                        }
                    }
                    .dynamicTypeSize(.accessibility3)
                }
                .padding(Spacing.page)
            }
            .background(Color(red: 0.2, green: 0.22, blue: 0.2))
            .environment(DemoServices.model(.signedOut))
            UserDefaults.standard.removeObject(forKey: "promptDismissed")
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(800))
            try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "prompt-long-ax.png"))
        }

        /// The cast's "+N" on the frosted panel, the page scrolled to the
        /// faces, closed and held tall: `cast-more-<pose>.png`.
        @Test(.enabled(if: folder != nil))
        func theCastsMoreCircle() async throws {
            let folder = try Self.output()
            await SnapshotArtwork.recorded(DemoRecordedSeries.stick)
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                let root = NavigationStack {
                    SeriesScreen(id: DemoRecordedSeries.stickID).toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1500))
                let scroll = try #require(Self.pageScroll(in: window))
                scroll.setContentOffset(CGPoint(x: 0, y: pose.size.height * 0.6), animated: false)
                try await Task.sleep(for: .milliseconds(1200))
                try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "cast-more-\(pose.name).png"))
            }
        }

        /// The page's own scroll view: the tallest vertical one.
        private static func pageScroll(in view: UIView) -> UIScrollView? {
            var best: UIScrollView?
            var stack = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView, scroll.contentSize.height > scroll.bounds.height,
                   scroll.contentSize.height > (best?.contentSize.height ?? 0) {
                    best = scroll
                }
                stack.append(contentsOf: next.subviews)
            }
            return best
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
