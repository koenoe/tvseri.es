import SwiftUI
import UIKit
@testable import tvseries

/// Loading against loaded, block by block: a page drawn on its placeholder
/// answer must put each block (`recordsSnapshotFrame`) where the loaded page
/// puts it, within 2 pt, so nothing moves when the answer lands.
@MainActor
enum FrameParity {
    /// The web's bar and the owner's: 2 pt on every edge.
    static let tolerance: CGFloat = 2

    /// `view` in `pose`, or hung from the window's top with a viewport
    /// `height` tall for a page whose lazy blocks lay out only on screen.
    /// A plain stack lays out every block, below the first screen too, so
    /// its frames are the page's own coordinates either way. The frames
    /// `recordsSnapshotFrame` saw once they held still, with `prefix`
    /// taken off the keys that carry it and the other keys dropped (`nil`
    /// keeps only unprefixed keys).
    static func frames(
        of view: some View,
        in pose: SnapshotWindow.Pose,
        height: CGFloat? = nil,
        prefix: String? = nil
    ) async throws -> [String: CGRect] {
        SnapshotFrames.frames = [:]
        let window = if let height {
            try SnapshotWindow.show(Color.clear.overlay(alignment: .top) { view.frame(height: height, alignment: .top) }, in: pose)
        } else {
            try SnapshotWindow.show(view, in: pose)
        }
        defer { window.isHidden = true }
        // Settled: drawn, then the same frames for half a second of screen
        // frames running (the demo answers land in a few frames; a first
        // window in a fresh process can still be laying out its insets).
        // A fixed 1.5 s and more before (12 Dec), per page.
        await SnapshotWindow.frames(until: { !SnapshotFrames.frames.isEmpty }, limit: 300)
        await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames }, quiet: 30, limit: 600)
        return Dictionary(uniqueKeysWithValues: SnapshotFrames.frames.compactMap { key, rect -> (String, CGRect)? in
            if let prefix {
                guard key.hasPrefix(prefix) else { return nil }
                return (String(key.dropFirst(prefix.count)), rect)
            }
            return key.hasPrefix("placeholder-") ? nil : (key, rect)
        })
    }

    /// Every way the loading frames miss the loaded ones: a block one page
    /// draws and the other doesn't, or an edge more than `tolerance` off.
    /// x and width are compared for every key; height for every key not in
    /// `unsizedHeight` (a block whose size comes with the answer, such as a
    /// Home card whose kind isn't known before it); y only for the keys in
    /// `y` (a block under such a one moves with it).
    static func misses(
        loading: [String: CGRect],
        loaded: [String: CGRect],
        keys: [String],
        y: Set<String>,
        unsizedHeight: Set<String> = [],
        tolerance: CGFloat = FrameParity.tolerance
    ) -> [String] {
        var misses: [String] = []
        for key in keys {
            guard let ghost = loading[key] else {
                misses.append("\(key): not drawn while loading")
                continue
            }
            guard let real = loaded[key] else {
                misses.append("\(key): not drawn when loaded")
                continue
            }
            var edges: [(String, CGFloat, CGFloat)] = [
                ("x", ghost.minX, real.minX),
                ("width", ghost.width, real.width),
            ]
            if !unsizedHeight.contains(key) {
                edges.append(("height", ghost.height, real.height))
            }
            if y.contains(key) {
                edges.append(("y", ghost.minY, real.minY))
            }
            for (edge, a, b) in edges where abs(a - b) > tolerance {
                misses.append("\(key).\(edge): loading \(a.rounded()) vs loaded \(b.rounded())")
            }
        }
        return misses
    }
}
