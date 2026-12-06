import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Home's board pairs on the demo stack (signed out): the whole page per
/// pose in one tall window (the pose comes from the width, so 466, 669 and
/// 951 keep closed, tall and wide), loaded and loading, with each section's
/// frame beside it (`home-full-<pose>-frames.json`, points from the top
/// left) for the crops; and the Spotlight's slides one by one, for the words
/// block against short, tall and missing logos and hooks. Writes PNGs to
/// `SNAPSHOT_DIR`; skipped without it, never gating a run.
@MainActor
@Suite(.serialized)
struct HomeSnapshotTests {
    private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

    private static let poses: [(name: String, width: CGFloat, spotlight: CGFloat)] = [
        ("closed", 466, 470),
        ("tall", 669, 500),
        ("wide", 951, 560),
    ]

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
                let image = try await render(root, size: CGSize(width: pose.width, height: 3600))
                try #require(image.pngData()).write(to: folder.appending(path: "\(name)-sim.png"))
                let frames = SnapshotFrames.frames.mapValues { [$0.minX, $0.minY, $0.width, $0.height] }
                try JSONEncoder().encode(frames).write(to: folder.appending(path: "\(name)-frames.json"))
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
        variants += [("written", written), ("nohook", noHook), ("longhook", longHook)]
        for pose in Self.poses {
            for variant in variants {
                let name = "spotlight-\(variant.name)-\(pose.name)"
                // A second slide, so the page control draws.
                let deck = SpotlightDeck(items: [variant.tile, slides[1]])
                let image = try await render(deck, size: CGSize(width: pose.width, height: pose.spotlight))
                try #require(image.pngData()).write(to: folder.appending(path: "\(name)-sim.png"))
            }
        }
    }

    private func render(_ view: some View, size: CGSize) async throws -> UIImage {
        let root = view
            .windowLayout()
            .tint(.white)
        let controller = UIHostingController(rootView: root)
        controller.view.backgroundColor = UIColor(named: "Ground")
        let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        defer { window.isHidden = true }
        try await Task.sleep(for: .milliseconds(1200))
        // The window as drawn, as PoseSnapshotTests takes it (no strategy
        // that re-hosts the controller and waits on a callback).
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        return UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
    }
}

/// The Spotlight alone at the top of a page, as Home draws it.
private struct SpotlightDeck: View {
    let items: [Home.Tile]

    @State private var position = 0.0

    var body: some View {
        NavigationStack {
            ScrollView {
                SpotlightCarousel(items: items, position: $position, insets: EdgeInsets())
            }
            .ignoresSafeArea(.container, edges: .top)
            .background(Color(ink: items[0].color).ignoresSafeArea())
        }
        .environment(DemoServices.model(.signedOut))
    }
}
