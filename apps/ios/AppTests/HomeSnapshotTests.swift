import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Home's board pairs on the demo stack (signed out): the whole page per
    /// pose, loaded and loading, scrolled a screen at a time and stitched (a
    /// window taller than the screen draws white), with each section's frame
    /// beside it (`home-full-<pose>-frames.json`, points from the page's top
    /// left) for the crops; and the Spotlight's slides one by one, for the words
    /// block against short, tall and missing logos and hooks. Writes PNGs to
    /// `SNAPSHOT_DIR`; skipped without it, never gating a run. The loading
    /// page's frames against the loaded page's are asserted, ungated, in
    /// `LoadingParityTests`.
    @MainActor
    @Suite(.serialized)
    struct HomeSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// The shared poses (`SnapshotWindow`).
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

        @Test(.enabled(if: folder != nil))
        func theWholePage() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            try FileManager.default.createDirectory(at: folder.appending(path: "logs"), withIntermediateDirectories: true)
            await SnapshotArtwork.home()
            for pose in Self.poses {
                for mode in [DemoServices.Mode.signedOut, .loading] {
                    let name = "home-full-\(pose.name)\(mode == .loading ? "-loading" : "")"
                    try Data().write(to: folder.appending(path: "logs/started-\(name)"), options: .atomic)
                    SnapshotFrames.frames = [:]
                    let root = HomeRoot().environment(DemoServices.model(mode))
                    let (image, frames) = try await renderWholePage(root, in: pose, loading: mode == .loading)
                    SnapshotPNG.write(image, to: folder.appending(path: "\(name)-sim.png"))
                    let points = frames.mapValues { [$0.minX, $0.minY, $0.width, $0.height] }
                    try JSONEncoder().encode(points).write(to: folder.appending(path: "\(name)-frames.json"))
                }
            }
        }

        @Test(.enabled(if: folder != nil))
        func theSpotlightsWords() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            await SnapshotArtwork.home()
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
            let slides = try #require(home.sections.first { $0.kind == .spotlight }?.items)
            var variants: [(name: String, tile: Home.Tile)] = slides.enumerated().map { ("slide\($0.offset)", $0.element) }
            var written = slides[0]
            written.logo = ""
            var noHook = slides[0]
            noHook.line = ""
            var longHook = slides[0]
            longHook.line = "A hook long enough to run past the words' column and end in an ellipsis on one line"
            // The longest hook the demo has, beside the dots held tall and wide.
            let longest = try #require(slides.max { $0.line.count < $1.line.count })
            variants += [("written", written), ("nohook", noHook), ("longhook", longHook), ("longest", longest)]
            for pose in Self.poses {
                // The whole screen: a shorter window wider than tall reads as wide.
                let window = pose
                for variant in variants {
                    let name = "spotlight-\(variant.name)-\(pose.name)"
                    // A second slide, so the page control draws.
                    let deck = SpotlightDeck(items: [variant.tile, slides[1]])
                    let image = try await render(deck, in: window)
                    SnapshotPNG.write(image, to: folder.appending(path: "\(name)-sim.png"))
                }
            }
        }

        private func render(_ view: some View, in pose: SnapshotWindow.Pose) async throws -> UIImage {
            let window = try SnapshotWindow.show(view, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(1200))
            return SnapshotWindow.draw(window)
        }

        /// The page a screen at a time. Home's scroll view is given a viewport
        /// as tall as the page (`pageHeight`), so the whole page lays out at
        /// once and the frames are the page's own coordinates; the window shows
        /// one screen of it, shifted up a screen at a time (setting the scroll
        /// view's offset from outside doesn't stick under SwiftUI).
        private func renderWholePage(_ view: some View, in pose: SnapshotWindow.Pose, loading: Bool) async throws -> (UIImage, [String: CGRect]) {
            let shift = PageShift()
            // The page is laid out taller than the screen: the Spotlight's stage
            // still follows the screen's height.
            let hosted = view.environment(\.spotlightScreenHeight, pose.size.height)
            let window = try SnapshotWindow.show(Shifted(shift: shift, height: Self.pageHeight, content: hosted), in: pose)
            defer { window.isHidden = true }
            // The page drawn: the loaded one's frames, or the placeholder's
            // (a loaded page shows its placeholder first, for longer than
            // the pause below in a fresh process's first window).
            let prefix = "placeholder-"
            await SnapshotWindow.frames(until: { SnapshotFrames.frames.keys.contains { $0.hasPrefix(prefix) == loading } }, limit: 600)
            try await Task.sleep(for: .milliseconds(1200))
            let frames = Dictionary(uniqueKeysWithValues: SnapshotFrames.frames.compactMap { key, rect -> (String, CGRect)? in
                let isPlaceholder = key.hasPrefix(prefix)
                guard isPlaceholder == loading else { return nil }
                return (isPlaceholder ? String(key.dropFirst(prefix.count)) : key, rect)
            })
            let height = pose.size.height
            let bottom = (frames.values.map(\.maxY).max() ?? height) + 64
            let total = min(Self.pageHeight, max(height, bottom))
            var slices: [(y: CGFloat, image: UIImage)] = []
            var y: CGFloat = 0
            while y < total {
                let offset = min(y, total - height)
                shift.y = offset
                try await Task.sleep(for: .milliseconds(700))
                slices.append((offset, SnapshotWindow.draw(window)))
                y += height
            }
            let format = UIGraphicsImageRendererFormat()
            format.scale = window.screen.scale
            let page = UIGraphicsImageRenderer(size: CGSize(width: pose.size.width, height: total), format: format).image { _ in
                for slice in slices {
                    slice.image.draw(at: CGPoint(x: 0, y: slice.y))
                }
            }
            return (page, frames)
        }

        /// Taller than any Home page in any pose.
        private static let pageHeight: CGFloat = 5000
    }
}

/// How far the page is shifted up in the window.
@MainActor @Observable
private final class PageShift {
    var y: CGFloat = 0
}

/// The page at its full height, shifted up by `shift.y`.
private struct Shifted<Content: View>: View {
    let shift: PageShift
    let height: CGFloat
    let content: Content

    var body: some View {
        // An overlay on the window-sized clear view: the page hangs from
        // the window's top (a taller root would be centred in it), and the
        // window layout still measures the window, so the pose is right.
        Color.clear
            .overlay(alignment: .top) {
                content
                    .frame(height: height, alignment: .top)
                    .offset(y: -shift.y)
            }
    }
}

/// The Spotlight alone at the top of a page, as Home draws it.
private struct SpotlightDeck: View {
    let items: [Home.Tile]

    @State private var ground = SpotlightGround()
    @State private var insets = EdgeInsets()
    @State private var screen: CGFloat = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                SpotlightCarousel(items: items, ground: ground, insets: insets)
            }
            .ignoresSafeArea(.container, edges: .top)
            // The bar's room and the screen's height, as HomeScreen reads them.
            .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
            .onGeometryChange(for: CGFloat.self) { $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom } action: { screen = $0 }
            .environment(\.spotlightScreenHeight, screen)
            .background(SpotlightGroundFill(slides: items, ground: ground))
        }
        .environment(DemoServices.model(.signedOut))
    }
}
