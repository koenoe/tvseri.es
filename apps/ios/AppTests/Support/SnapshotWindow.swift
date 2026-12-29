import SwiftUI
import Testing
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
    struct Pose: Sendable, CustomTestStringConvertible {
        let name: String
        let size: CGSize
        /// The vertical bar's room on the trailing side.
        let bar: CGFloat
        /// How far the device's own status bar reaches down the window: none
        /// closed and open wide, where the Duo's sits in the vertical bar.
        var statusBar: CGFloat = 0

        /// The device's insets on top of the simulator's (closed: none on
        /// top, 84 for its bar, 34 for the home indicator, in every pose),
        /// for `show(systemInsets:)`.
        var systemInsets: UIEdgeInsets { UIEdgeInsets(top: statusBar, left: 0, bottom: 0, right: 0) }
        var testDescription: String { name }
    }

    nonisolated static let closed = Pose(name: "closed", size: CGSize(width: 466, height: 678), bar: 66)
    nonisolated static let tall = Pose(name: "tall", size: CGSize(width: 669, height: 951), bar: 0, statusBar: 84)
    nonisolated static let wide = Pose(name: "wide", size: CGSize(width: 951, height: 669), bar: 66)
    /// Wide first: the pose of the P0 freeze, so a hang there shows first.
    nonisolated static let all = [wide, tall, closed]
    /// An upright iPhone 16 Pro Max: the welcome's fourth size, outside
    /// `all` so the Duo suites keep their three poses.
    nonisolated static let proMax = Pose(name: "promax", size: CGSize(width: 440, height: 956), bar: 0)
    nonisolated static let welcomePoses = all + [proMax]
    /// An iPhone other than the Duo: its status bar across the top.
    nonisolated static let iPhone = Pose(name: "iphone", size: CGSize(width: 402, height: 874), bar: 0, statusBar: 62)

    /// A synthetic wide window on an ordinary iPhone presents a form
    /// sheet. Exercise the bottom sheet at its device's own width.
    static var sheetPose: Pose {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        return scene?.traitCollection.verticalBarEdge == .unspecified ? iPhone : tall
    }

    /// Shows `root` in a key window of the pose, measured as the app does
    /// (`windowLayout()`), and returns the window; hide it when done.
    /// `systemInsets` turns UIKit's safe area back on with those insets on
    /// top of the simulator's, for a screen whose layout reads its insets.
    /// The frames recorded so far go: a wait never sees the last window's.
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
        let window = Self.window(in: scene)
        window.frame = CGRect(origin: .zero, size: pose.size)
        SnapshotFrames.frames = [:]
        window.rootViewController = controller
        window.makeKeyAndVisible()
        return window
    }

    /// Shows `root` with the simulator's own insets, for what the keyboard or
    /// a turn of the scene moves: `size` of it, or the scene's.
    static func showBare(_ root: some View, size: CGSize? = nil, in scene: UIWindowScene) -> UIWindow {
        let window = Self.window(in: scene)
        window.frame = CGRect(origin: .zero, size: size ?? scene.effectiveGeometry.coordinateSpace.bounds.size)
        SnapshotFrames.frames = [:]
        window.rootViewController = UIHostingController(rootView: root.windowLayout().tint(.white))
        window.makeKeyAndVisible()
        return window
    }

    /// A new window in `scene` for a test (`TestWindow`): hidden, it leaves
    /// the scene.
    static func window(in scene: UIWindowScene) -> UIWindow {
        TestWindow(windowScene: scene)
    }

    /// The page's scroll view: the one with the most to scroll.
    static func primaryScroll(in view: UIView) -> UIScrollView? {
        view.descendants(UIScrollView.self)
            .filter { $0.contentSize.height > $0.bounds.height }
            .max { $0.contentSize.height < $1.contentSize.height }
    }

    /// The controller presented over all the others, if one is.
    static func presented(in window: UIWindow) -> UIViewController? {
        var top = window.rootViewController?.presentedViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }

    /// Its view, once it's in the window: read without loading it, which
    /// would go ahead of UIKit.
    static func presentedView(in window: UIWindow) -> UIView? {
        presented(in: window)?.viewIfLoaded.flatMap { $0.window == nil ? nil : $0 }
    }

    /// The window as drawn on screen, presented sheets included.
    static func draw(_ window: UIWindow) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        return UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
    }

    /// Waits `count` screen frames: a number of layout passes, not a guess
    /// at wall time.
    static func frames(_ count: Int) async {
        for _ in 0..<count {
            await withCheckedContinuation { continuation in
                OneFrame(continuation).start()
            }
        }
    }

    /// Waits frame by frame until `done`, at most `limit` frames; whether it
    /// came true. The one condition wait every window suite shares.
    @discardableResult
    static func frames(until done: () -> Bool, limit: Int = 240) async -> Bool {
        for _ in 0..<limit {
            if done() { return true }
            await frames(1)
        }
        return done()
    }

    /// Waits frame by frame until `read` gives the same value `quiet` frames
    /// running (a push, a turn or an answer has stopped moving it), at most
    /// `limit` frames; whether it held still.
    @discardableResult
    static func frames<Value: Equatable>(untilStill read: () -> Value, quiet: Int = 30, limit: Int = 900) async -> Bool {
        var last = read()
        var still = 0
        for _ in 0..<limit {
            await frames(1)
            let now = read()
            if now == last {
                still += 1
                if still >= quiet { return true }
            } else {
                last = now
                still = 0
            }
        }
        return false
    }

    /// Waits until the page has settled: no recorded frame moves and no
    /// probed body runs for `quiet` frames, at most `limit`. For the wait
    /// before a measurement, once its answer has landed (wait on that
    /// first), in place of a fixed sleep sized for a loaded machine (12 Dec:
    /// the suite's time); never for the window a measurement watches.
    @discardableResult
    static func settle(quiet: Int = 20, limit: Int = 240) async -> Bool {
        await frames(untilStill: { Landing(bodies: LayoutProbe.counts.values.reduce(0, +), frames: SnapshotFrames.frames) }, quiet: quiet, limit: limit)
    }

    private struct Landing: Equatable {
        let bodies: Int
        let frames: [String: CGRect]
    }

    enum SnapshotError: Error {
        case noScene
    }
}

/// One display-link tick, then it lets the waiting test go on.
@MainActor
private final class OneFrame: NSObject {
    private var continuation: CheckedContinuation<Void, Never>?
    private var link: CADisplayLink?

    init(_ continuation: CheckedContinuation<Void, Never>) {
        self.continuation = continuation
    }

    func start() {
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        self.link = link
    }

    @objc private func tick() {
        link?.invalidate()
        link = nil
        continuation?.resume()
        continuation = nil
    }
}

/// A test's window, out of the scene once the test hides it. A hidden window
/// something still holds stays in the scene with its whole SwiftUI tree,
/// which goes on answering the keyboard, environment and layout passes:
/// after a long run 10 of them took a third of the frames from Search
/// opening (`SearchNoJumpTests`, 12 Dec). Torn down as it's hidden, every
/// suite starts in the scene the app has, whatever ran before.
///
/// Hidden mid-transition (a push, a pop or a sheet still animating), a
/// window left UIKit's keyboard handling waiting on a transition that never
/// ended: for the rest of the run SwiftUI's keyboard safe area stayed empty
/// and every Search keyboard suite after it failed (12 Dec; ten tests end
/// that way). So the hide waits for the transition, out of sight and out of
/// reach, whatever the test does.
final class TestWindow: UIWindow {
    override var isHidden: Bool {
        get { super.isHidden }
        set {
            guard newValue, !super.isHidden else {
                super.isHidden = newValue
                return
            }
            endEditing(true)
            if let moving = Self.transitioning(from: rootViewController), let coordinator = moving.transitionCoordinator {
                alpha = 0
                isUserInteractionEnabled = false
                // Holds the window until the transition ends, then hides it.
                coordinator.animate(alongsideTransition: nil) { _ in
                    DispatchQueue.main.async { self.isHidden = true }
                }
                return
            }
            super.isHidden = true
            rootViewController = nil
            windowScene = nil
        }
    }

    private static func transitioning(from root: UIViewController?) -> UIViewController? {
        var controllers = root.map { [$0] } ?? []
        while let next = controllers.popLast() {
            if next.transitionCoordinator != nil { return next }
            controllers.append(contentsOf: next.children)
            if let presented = next.presentedViewController { controllers.append(presented) }
        }
        return nil
    }
}
