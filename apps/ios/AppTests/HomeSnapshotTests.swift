import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Home's board pairs on the demo stack (signed out): the whole page per
/// pose, loaded and loading, scrolled a screen at a time and stitched (a
/// window taller than the screen draws white), with each section's frame
/// beside it (`home-full-<pose>-frames.json`, points from the page's top
/// left) for the crops; and the Spotlight's slides one by one, for the words
/// block against short, tall and missing logos and hooks. Writes PNGs to
/// `SNAPSHOT_DIR`; skipped without it, never gating a run.
@MainActor
@Suite(.serialized)
struct HomeSnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    /// The shared poses (`SnapshotWindow`), with each one's Spotlight height.
    private static let poses: [(pose: SnapshotWindow.Pose, spotlight: CGFloat)] = [
        (SnapshotWindow.closed, 470),
        (SnapshotWindow.tall, 500),
        (SnapshotWindow.wide, 560),
    ]

    @Test(.enabled(if: folder != nil))
    func theWholePage() async throws {
        let folder = URL(filePath: try #require(Self.folder))
        try FileManager.default.createDirectory(at: folder.appending(path: "logs"), withIntermediateDirectories: true)
        await SnapshotArtwork.home()
        for (pose, _) in Self.poses {
            for mode in [DemoServices.Mode.signedOut, .loading] {
                let name = "home-full-\(pose.name)\(mode == .loading ? "-loading" : "")"
                try Data().write(to: folder.appending(path: "logs/started-\(name)"), options: .atomic)
                SnapshotFrames.frames = [:]
                let root = HomeRoot().environment(DemoServices.model(mode))
                let (image, frames) = try await renderWholePage(root, in: pose)
                try #require(image.pngData()).write(to: folder.appending(path: "\(name)-sim.png"))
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
        for (pose, spotlight) in Self.poses {
            let window = SnapshotWindow.Pose(name: pose.name, size: CGSize(width: pose.size.width, height: spotlight), bar: pose.bar)
            for variant in variants {
                let name = "spotlight-\(variant.name)-\(pose.name)"
                // A second slide, so the page control draws.
                let deck = SpotlightDeck(items: [variant.tile, slides[1]])
                let image = try await render(deck, in: window)
                try #require(image.pngData()).write(to: folder.appending(path: "\(name)-sim.png"))
            }
        }
    }

    private func render(_ view: some View, in pose: SnapshotWindow.Pose) async throws -> UIImage {
        let window = try SnapshotWindow.show(view, in: pose)
        defer { window.isHidden = true }
        try await Task.sleep(for: .milliseconds(1200))
        return SnapshotWindow.draw(window)
    }

    /// The page a screen at a time: the frames as laid out at the top (the
    /// page's own coordinates), then each screen drawn and stacked.
    private func renderWholePage(_ view: some View, in pose: SnapshotWindow.Pose) async throws -> (UIImage, [String: CGRect]) {
        let window = try SnapshotWindow.show(view, in: pose)
        defer { window.isHidden = true }
        try await Task.sleep(for: .milliseconds(1200))
        let frames = SnapshotFrames.frames
        let height = pose.size.height
        let scroll = try #require(Self.pageScroll(in: window))
        let total = max(height, scroll.contentSize.height)
        var slices: [(y: CGFloat, image: UIImage)] = []
        var y: CGFloat = 0
        while y < total {
            let offset = min(y, total - height)
            scroll.setContentOffset(CGPoint(x: 0, y: offset - scroll.adjustedContentInset.top), animated: false)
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

    /// Home's vertical scroll view: the one whose content runs past it.
    private static func pageScroll(in view: UIView) -> UIScrollView? {
        if let scroll = view as? UIScrollView, scroll.contentSize.height > scroll.bounds.height + 1 {
            return scroll
        }
        for subview in view.subviews {
            if let found = pageScroll(in: subview) { return found }
        }
        return nil
    }
}

/// The Spotlight alone at the top of a page, as Home draws it.
private struct SpotlightDeck: View {
    let items: [Home.Tile]

    @State private var position = 0.0
    @State private var insets = EdgeInsets()

    var body: some View {
        NavigationStack {
            ScrollView {
                SpotlightCarousel(items: items, position: $position, insets: insets)
            }
            .ignoresSafeArea(.container, edges: .top)
            // The bar's room, as HomeScreen reads it.
            .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
            .background(Color(ink: items[0].color).ignoresSafeArea())
        }
        .environment(DemoServices.model(.signedOut))
    }
}
