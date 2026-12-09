import SwiftUI
import UIKit
@testable import tvseries

/// The one pose model for every snapshot suite (Home, the series page, the
/// shell): a window of each Duo pose's size, the simulator's own screen
/// insets switched off (it gives a hosted window an 84 pt trailing inset in
/// every pose), and instead the trailing room the boards give the vertical
/// bar: 66 closed and open wide (content ends 98 from the edge, the page's
/// 32 inside it), none held tall, where the bars are top and bottom. The
/// Duo's real bar inset is the system's and is checked on the device.
@MainActor
enum SnapshotWindow {
    struct Pose {
        let name: String
        let size: CGSize
        /// The vertical bar's room on the trailing side.
        let bar: CGFloat
    }

    static let closed = Pose(name: "closed", size: CGSize(width: 466, height: 678), bar: 66)
    static let tall = Pose(name: "tall", size: CGSize(width: 669, height: 951), bar: 0)
    static let wide = Pose(name: "wide", size: CGSize(width: 951, height: 669), bar: 66)
    /// Wide first: the pose of the P0 freeze, so a hang there shows first.
    static let all = [wide, tall, closed]

    /// Shows `root` in a key window of the pose, measured as the app does
    /// (`windowLayout()`), and returns the window; hide it when done.
    /// `systemInsets` turns UIKit's safe area back on with those insets on
    /// top of the simulator's, for a screen whose layout reads its insets.
    static func show(_ root: some View, in pose: Pose, systemInsets: UIEdgeInsets? = nil) throws -> UIWindow {
        let content = root
            .windowLayout()
            .safeAreaPadding(.trailing, pose.bar)
            .tint(.white)
        let controller = UIHostingController(rootView: content)
        if let systemInsets {
            controller.safeAreaRegions = .container
            controller.additionalSafeAreaInsets = systemInsets
        } else {
            controller.safeAreaRegions = []
        }
        controller.view.backgroundColor = UIColor(named: "Ground")
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
            throw SnapshotError.noScene
        }
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: pose.size)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        return window
    }

    /// The window as drawn on screen, presented sheets included.
    static func draw(_ window: UIWindow) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        return UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
    }

    enum SnapshotError: Error {
        case noScene
    }
}
