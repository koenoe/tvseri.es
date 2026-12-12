import Core
import SwiftUI
import UIKit

/// The touch behind a button's action, for the press gate (`PressGate`): a
/// SwiftUI `Button` tells its action neither where the finger was nor how
/// many taps the system counted, so one recogniser on the window notes
/// every touch as it begins and the action reads the last one. A press with
/// no recent touch (VoiceOver's double-tap, Full Keyboard Access, a menu
/// item) has no spot: nil, and the gate keys it only.
///
/// It also notes the scrolls under the touch (`scroll`): whether one was
/// moving as it began, and how far they have moved since, so a control in
/// a scroll can tell a press from a scroll (`SeasonLineGesture`).
@MainActor
enum TouchSpot {
    private static var last: (point: CGPoint, taps: Int, at: TimeInterval)?
    private static var scrolls: (views: [Weak], offsets: [CGPoint], moving: Bool)?

    private struct Weak {
        weak var view: UIScrollView?
    }

    /// Longer than a press, shorter than the next deliberate one: a touch
    /// older than this didn't press the control acting now.
    private static let reach: TimeInterval = 1

    /// The touch pressing the control whose action runs now, in window points.
    static var info: PressGate.Info? {
        guard !UIAccessibility.isVoiceOverRunning,
              let last,
              ProcessInfo.processInfo.systemUptime - last.at < reach
        else { return nil }
        return PressGate.Info(x: last.point.x, y: last.point.y, taps: last.taps)
    }

    /// The scrolls the last touch took part in; nil with no recent touch.
    static var scroll: SeasonLineGesture.ScrollTouch? {
        guard info != nil, let scrolls else { return nil }
        let moved = zip(scrolls.views, scrolls.offsets).map { weak, start in
            guard let view = weak.view else { return 0.0 }
            return Double(hypot(view.contentOffset.x - start.x, view.contentOffset.y - start.y))
        }
        return SeasonLineGesture.ScrollTouch(beganOnMovingScroll: scrolls.moving, scrolled: moved.max() ?? 0)
    }

    fileprivate static func note(_ touch: UITouch) {
        last = (touch.location(in: nil), touch.tapCount, touch.timestamp)
        // The window's recogniser sees the touch before the scrolls do, so
        // a glide it stops still reads as moving here.
        var views: [UIScrollView] = []
        var view = touch.view
        while let current = view {
            if let scroll = current as? UIScrollView { views.append(scroll) }
            view = current.superview
        }
        scrolls = (
            views.map { Weak(view: $0) },
            views.map(\.contentOffset),
            views.contains { $0.isDragging || $0.isDecelerating }
        )
    }
}

/// Puts the touch recogniser on the window this view lands in (once per
/// window): sheets and covers present in the same window, so it sees them too.
struct TouchSpotRecorder: UIViewRepresentable {
    func makeUIView(context: Context) -> Probe { Probe() }
    func updateUIView(_ view: Probe, context: Context) {}

    final class Probe: UIView {
        override func didMoveToWindow() {
            super.didMoveToWindow()
            guard let window, !(window.gestureRecognizers ?? []).contains(where: { $0 is Recogniser }) else { return }
            window.addGestureRecognizer(Recogniser())
        }
    }

    /// Notes each touch as it begins and never recognises, so every other
    /// gesture and control works as if it weren't there.
    private final class Recogniser: UIGestureRecognizer, UIGestureRecognizerDelegate {
        init() {
            super.init(target: nil, action: nil)
            cancelsTouchesInView = false
            delaysTouchesBegan = false
            delaysTouchesEnded = false
            delegate = self
        }

        override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
            if let touch = touches.first {
                TouchSpot.note(touch)
            }
            state = .failed
        }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
            true
        }
    }
}
