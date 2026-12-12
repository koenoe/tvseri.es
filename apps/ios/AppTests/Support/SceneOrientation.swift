import UIKit

/// The test host's scene turned through `requestGeometryUpdate`, as the
/// device's fold turns it. On a busy simulator a turn lands seconds after
/// it is asked for, so a turn waits until the scene is there, never for a
/// fixed time: `SceneTurnTests` asked for upright on its way out and left,
/// and the next suite's keyboard rose while the scene was still turning
/// (`SearchKeyboardRideTests`, 11 Dec, in full runs only).
@MainActor
enum SceneOrientation {
    /// Asks for `orientation` and waits for the scene to be in it and still;
    /// false when it isn't by `timeout`.
    @discardableResult
    static func turn(
        _ scene: UIWindowScene,
        to orientation: UIInterfaceOrientationMask,
        timeout: Duration = .seconds(15)
    ) async throws -> Bool {
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: orientation))
        return try await settle(scene, in: orientation, timeout: timeout)
    }

    /// Waits for the scene to be in `orientation` with no turn running.
    static func settle(
        _ scene: UIWindowScene,
        in orientation: UIInterfaceOrientationMask,
        timeout: Duration = .seconds(15)
    ) async throws -> Bool {
        let clock = ContinuousClock()
        let deadline = clock.now + timeout
        while clock.now < deadline {
            if isIn(orientation, scene), !isTurning(scene) {
                // The turn's last layout pass, after its animation.
                try await Task.sleep(for: .milliseconds(300))
                if isIn(orientation, scene), !isTurning(scene) { return true }
            }
            try await Task.sleep(for: .milliseconds(50))
        }
        return false
    }

    private static func isIn(_ orientation: UIInterfaceOrientationMask, _ scene: UIWindowScene) -> Bool {
        let size = scene.effectiveGeometry.coordinateSpace.bounds.size
        return orientation.contains(.portrait) ? size.height > size.width : size.width > size.height
    }

    /// A window's root still inside a rotation's transition.
    private static func isTurning(_ scene: UIWindowScene) -> Bool {
        scene.windows.contains { $0.rootViewController?.transitionCoordinator != nil }
    }
}
