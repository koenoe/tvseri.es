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
        /// The status bar's room (an upright iPhone; the Duo's closed and
        /// wide windows have none, its status sits in the vertical bar).
        var top: CGFloat = 0
        /// The room at the foot: the home indicator and, where it floats
        /// there, the tab bar.
        var bottom: CGFloat = 0
    }

    static let closed = Pose(name: "closed", size: CGSize(width: 466, height: 678), bar: 66)
    static let tall = Pose(name: "tall", size: CGSize(width: 669, height: 951), bar: 0)
    static let wide = Pose(name: "wide", size: CGSize(width: 951, height: 669), bar: 66)
    /// Wide first: the pose of the P0 freeze, so a hang there shows first.
    static let all = [wide, tall, closed]
    /// An upright iPhone other than the Duo (the owner's 16 Pro Max): the
    /// status bar on top, the tab bar floating at the foot (83 with the
    /// home indicator), no side bar.
    static let upright = Pose(name: "upright", size: CGSize(width: 440, height: 956), bar: 0, top: 62, bottom: 83)

    /// Shows `root` in a key window of the pose, measured as the app does
    /// (`windowLayout()`), and returns the window; hide it when done.
    /// `systemInsets` turns UIKit's safe area back on with those insets on
    /// top of the simulator's, for a screen whose layout reads its insets.
    static func show(_ root: some View, in pose: Pose, systemInsets: UIEdgeInsets? = nil) throws -> UIWindow {
        let content = root
            .windowLayout()
            .safeAreaPadding(.trailing, pose.bar)
            .safeAreaPadding(.top, pose.top)
            .safeAreaPadding(.bottom, pose.bottom)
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

    /// The page's scroll view: the one with the most to scroll.
    static func primaryScroll(in view: UIView) -> UIScrollView? {
        var best: UIScrollView?
        var stack = [view]
        while let next = stack.popLast() {
            if let scroll = next as? UIScrollView, scroll.contentSize.height > scroll.bounds.height,
               scroll.contentSize.height > (best?.contentSize.height ?? 0) {
                best = scroll
            }
            stack.append(contentsOf: next.subviews)
        }
        return best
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
