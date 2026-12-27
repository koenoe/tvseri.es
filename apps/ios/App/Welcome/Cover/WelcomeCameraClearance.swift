import CoreGraphics

/// How far the top chrome's leading and trailing controls must stand in to
/// stay off a camera (`reservedRegions(kind: .occlusion)`, where touches are
/// suppressed). The outer camera on the Duo closed sits in the top trailing
/// corner upright and on a side when it's turned; only a region that
/// reaches the chrome's row moves its controls.
nonisolated struct WelcomeCameraClearance: Equatable, Sendable {
    var leading: CGFloat = 0
    var trailing: CGFloat = 0

    /// The gap kept between a control and the camera's edge.
    static let gap: CGFloat = 8
    /// The outer camera's reach from the trailing edge, closed upright, for
    /// a device that reports no occlusion region.
    static let unreportedClosedTrailing: CGFloat = 84
    /// Held tall, where the system's own bar items stop beside the clock and
    /// the signal ring, which no region reports (measured on the owner's Duo:
    /// the capsule starts 130 from the edge).
    static let tallClockTrailing: CGFloat = 143

    init(leading: CGFloat = 0, trailing: CGFloat = 0) {
        self.leading = leading
        self.trailing = trailing
    }

    /// - Parameters:
    ///   - cameras: the active occlusion regions, in the row's space.
    ///   - row: the row's bounds in the same space.
    init(cameras: [CGRect], row: CGRect) {
        for camera in cameras where camera.maxY > row.minY && camera.minY < row.maxY {
            if camera.midX > row.midX {
                trailing = max(trailing, row.maxX - camera.minX + Self.gap)
            } else {
                leading = max(leading, camera.maxX - row.minX + Self.gap)
            }
        }
    }

    /// The row's leading and trailing padding: the layout's own inset, or
    /// further in where a camera reaches it.
    func insets(base: CGFloat) -> (leading: CGFloat, trailing: CGFloat) {
        (max(base, leading), max(base, trailing))
    }
}
