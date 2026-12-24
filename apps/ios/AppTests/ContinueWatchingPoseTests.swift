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
        @Test func theCardKeepsItsStateThroughAFold() async throws {
            let log = IdentityLog()
            let root = PanesHost {
                IdentityProbe(log: log).frame(height: 200)
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(until: { !log.appeared.isEmpty })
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
                        key: GlassBake.Key(source: source, recipe: "pose-test", size: size),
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

        private nonisolated static func red() -> CGImage? {
            GlassBake.draw(CGSize(width: 4, height: 4)) { context in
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
