import Core
import SwiftUI
import Synchronization
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Folding re-lays out Continue watching's card, never rebuilds it
    /// (DESIGN.md, One view tree across poses): the card's state and its
    /// glass bake carry through closed, open wide and held tall.
    @MainActor
    struct ContinueWatchingPoseTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test func theCardKeepsItsStateThroughAFold() async throws {
            let log = IdentityLog()
            let root = PanesHost {
                IdentityProbe(log: log).frame(height: 200)
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(500))
            #expect(log.appeared.count == 1)

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed, SnapshotWindow.wide] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(400))
            }

            #expect(log.appeared.count == 1, "the card was built again: it appeared \(log.appeared.count) times")
            #expect(Set(log.appeared).count == 1, "the card's state was reset by a fold")
        }

        /// The fold to a new size bakes that size once, and until it lands
        /// the last bake stays on screen, stretched: never bare glass. A pose
        /// that comes back finds its bake in the cache.
        @Test func theGlassBakeCarriesThroughAFold() async throws {
            let bakes = BakeLog()
            let source = "pose-test-\(UUID().uuidString)"
            let root = PanesHost {
                GeometryReader { proxy in
                    let size = proxy.size
                    BakedGlassImage(
                        key: GlassBake.Key(source: source, recipe: "pose-test", size: size, blur: GlassBake.blur),
                        fades: false,
                        make: {
                            // The first size bakes at once; a later one takes
                            // its time, so the fold shows what stands in.
                            if bakes.record(size) > 1 { try? await Task.sleep(for: .seconds(3)) }
                            return Self.red().map { GlassBake.Made(image: $0) }
                        }
                    )
                }
                .frame(height: 200)
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(600))
            #expect(try Self.isRed(window), "the closed bake never drew")

            window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(400))
            #expect(try Self.isRed(window), "the glass went bare while the wide size baked")

            try await Task.sleep(for: .seconds(3.5))
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(600))
            #expect(bakes.count == 2, "baked \(bakes.count) times for two sizes: \(bakes.sizes)")
            #expect(try Self.isRed(window))
        }

        /// Board pairs for the section and its ghost per pose, with the lane
        /// and with the card alone. Writes PNGs to `SNAPSHOT_DIR`; skipped
        /// without it.
        @Test(.enabled(if: folder != nil))
        func continueWatchingSnapshots() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            let full = try #require(HomeMe.placeholderFull.continueWatching)
            var single = full
            single.items = Array(full.items.prefix(1))
            let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]
            for pose in poses {
                let tall = SnapshotWindow.Pose(name: pose.name, size: CGSize(width: pose.size.width, height: 1100), bar: pose.bar)
                let scenes: [(String, AnyView)] = [
                    ("continue", AnyView(ContinueWatchingSection(continueWatching: full))),
                    ("continue-synced", AnyView(ContinueWatchingSection(continueWatching: ContinueWatchingLayoutTests.synced(full), syncNote: ContinueWatchingLayoutTests.note))),
                    ("continue-single", AnyView(ContinueWatchingSection(continueWatching: single))),
                    ("continue-ghost", AnyView(ContinueWatchingGhost(data: full))),
                    ("continue-single-ghost", AnyView(ContinueWatchingGhost(data: single))),
                ]
                for (name, scene) in scenes {
                    let root = NavigationStack {
                        ScrollView { scene.padding(.vertical, Spacing.s24) }
                            .background(Color(.ground).ignoresSafeArea())
                    }
                    .environment(DemoServices.model(.signedIn))
                    // The synced row's day as the layout tests word it
                    .environment(\.today, ContinueWatchingLayoutTests.today)
                    let window = try SnapshotWindow.show(root, in: tall)
                    try await Task.sleep(for: .milliseconds(1500))
                    let image = SnapshotWindow.draw(window)
                    window.isHidden = true
                    SnapshotPNG.write(image, to: folder.appending(path: "\(name)-\(pose.name)-sim.png"))
                }
            }
        }

        private nonisolated static func red() -> CGImage? {
            GlassBake.draw(CGSize(width: 4, height: 4), scale: 1) { context in
                context.setFillColor(UIColor.red.cgColor)
                context.fill(CGRect(x: 0, y: 0, width: 4, height: 4))
            }
        }

        /// The card's top-left area, inside it in every pose.
        private static func isRed(_ window: UIWindow) throws -> Bool {
            let image = try #require(SnapshotWindow.draw(window).cgImage)
            let scale = window.screen.scale
            let x = Int(40 * scale), y = Int(40 * scale)
            var pixel = [UInt8](repeating: 0, count: 4)
            let context = try #require(CGContext(
                data: &pixel,
                width: 1,
                height: 1,
                bitsPerComponent: 8,
                bytesPerRow: 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: -x, y: -(image.height - 1 - y), width: image.width, height: image.height))
            return pixel[0] > 200 && pixel[1] < 60 && pixel[2] < 60
        }
    }
}

/// The panes as the section uses them: side by side when the window is wide.
private struct PanesHost<Card: View>: View {
    @ViewBuilder let card: Card

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        ScrollView {
            ContinueWatchingPanes(
                sideBySide: kitWide,
                card: { card },
                lane: Color.blue.frame(height: 100)
            )
        }
    }
}

@MainActor
private final class IdentityLog {
    var appeared: [UUID] = []
}

/// A card with state of its own: a new identity is a new value.
private struct IdentityProbe: View {
    let log: IdentityLog
    @State private var identity = UUID()

    var body: some View {
        Color.orange.onAppear { log.appeared.append(identity) }
    }
}

private nonisolated final class BakeLog: Sendable {
    private let made = Mutex<[CGSize]>([])

    var sizes: [CGSize] { made.withLock { $0 } }
    var count: Int { sizes.count }

    /// Notes a bake of `size` and returns how many there have been.
    func record(_ size: CGSize) -> Int {
        made.withLock {
            $0.append(size)
            return $0.count
        }
    }
}
