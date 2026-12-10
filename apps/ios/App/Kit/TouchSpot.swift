import Core
import SwiftUI
import UIKit

/// The touch behind a button's action, for the press gate (`PressGate`): a
/// SwiftUI `Button` tells its action neither where the finger was nor how
/// many taps the system counted, so one recogniser on the window notes
/// every touch as it begins and the action reads the last one. A press with
/// no recent touch (VoiceOver's double-tap, Full Keyboard Access, a menu
/// item) has no spot: nil, and the gate keys it only.
@MainActor
enum TouchSpot {
    private static var last: (point: CGPoint, taps: Int, at: TimeInterval)?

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

    fileprivate static func note(_ touch: UITouch) {
        last = (touch.location(in: nil), touch.tapCount, touch.timestamp)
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
