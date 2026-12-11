import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings comes in at its final width (owner, 11 Dec, open wide on the
    /// Duo: "it opens and then grows in width in two steps instead of
    /// opening at the full width straight away"). Sampled every frame from
    /// the moment it's asked for: each of its scroll views (open wide the
    /// sidebar and the pane, otherwise the one column) keeps the layout size
    /// it's first drawn at. Layout sizes leave the entrance's scale out, so
    /// only scale and opacity may animate.
    @MainActor
    struct SettingsEntranceWidthTests {
        @Test func settingsComesInAtItsFinalWidthInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let overlays = OverlayPresenter<ShellSheet>()
                let root = ShellView(initialTab: .library, initialLibrary: .watching, overlays: overlays).environment(model)
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1500))
                let before = Set(Self.scrollViews(in: window).map(ObjectIdentifier.init))

                overlays.open(.settings)
                var samples: [[CGSize]] = []
                for _ in 0..<90 {
                    await SnapshotWindow.frames(1)
                    let shown = Self.scrollViews(in: window)
                        .filter { !before.contains(ObjectIdentifier($0)) && $0.window != nil }
                        .sorted { $0.convert(CGPoint.zero, to: window).x < $1.convert(CGPoint.zero, to: window).x }
                        .map { Self.rounded($0.bounds.size) }
                    samples.append(shown)
                }

                let drawn = samples.drop { $0.isEmpty }
                // Each size and the frame it was first drawn at.
                let distinct = drawn.indices.reduce(into: [(frame: Int, sizes: [CGSize])]()) { runs, index in
                    if runs.last?.sizes != drawn[index] { runs.append((index, drawn[index])) }
                }
                print("SETTINGS ENTRANCE \(pose.name): \(distinct.map { "frame \($0.frame): \($0.sizes.map { "\(Int($0.width))x\(Int($0.height))" })" })")
                #expect(!drawn.isEmpty, "\(pose.name): Settings never drew a scroll view")
                let widths = drawn.map { $0.map(\.width) }
                #expect(Set(widths).count <= 1, "\(pose.name): Settings' columns changed width as it came in: \(Self.runs(widths))")
            }
        }

        private static func scrollViews(in view: UIView) -> [UIScrollView] {
            var found: [UIScrollView] = []
            var stack = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView, !scroll.isHidden, scroll.bounds.width > 1 {
                    found.append(scroll)
                }
                stack.append(contentsOf: next.subviews)
            }
            return found
        }

        private static func rounded(_ size: CGSize) -> CGSize {
            CGSize(width: size.width.rounded(), height: size.height.rounded())
        }

        /// The widths each time they changed, for the failure's message.
        private static func runs(_ widths: [[CGFloat]]) -> [[Int]] {
            widths.reduce(into: [[Int]]()) { runs, sample in
                let ints = sample.map { Int($0) }
                if runs.last != ints { runs.append(ints) }
            }
        }
    }
}
