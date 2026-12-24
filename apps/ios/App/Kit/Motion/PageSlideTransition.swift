import SwiftUI
import UIKit

/// Directional horizontal slide + opacity fade (the web's `PAGE_SLIDE`: `±40 pt`,
/// `0.28 s` ease-out) when stepping between episodes, Calendar months or days.
struct PageSlideTransition: Transition {
    static let distance: CGFloat = 40
    static let curve: Animation = .timingCurve(0.22, 1, 0.36, 1, duration: 0.28)

    let offset: CGFloat

    static func directional(stepped: Bool, direction: CGFloat, reduceMotion: Bool) -> AnyTransition {
        guard stepped, !reduceMotion else { return .opacity }
        return .asymmetric(
            insertion: AnyTransition(PageSlideTransition(offset: direction * distance)),
            removal: AnyTransition(PageSlideTransition(offset: -direction * distance))
        )
    }

    /// A step's curve; anything else (a pick, Reduce Motion) fades.
    static func animation(stepped: Bool, reduceMotion: Bool) -> Animation {
        stepped && !reduceMotion ? curve : .easeOut(duration: 0.2)
    }

    func body(content: Content, phase: TransitionPhase) -> some View {
        content
            .offset(x: phase.isIdentity ? 0 : offset)
            .opacity(phase.isIdentity ? 1 : 0)
    }
}

/// UIKit horizontal pan gesture (`UIGestureRecognizerRepresentable`) that only
/// begins on predominantly horizontal drags (`|vx| > |vy| * 1.2`), so vertical
/// scroll views stay responsive while left/right swipes step cleanly.
struct HorizontalPageSwipe: UIGestureRecognizerRepresentable {
    /// 1 for the next page (a swipe left), -1 for the one before.
    let onStep: (Int) -> Void

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let pan = gestureRecognizer as? UIPanGestureRecognizer else { return false }
            let v = pan.velocity(in: pan.view)
            return abs(v.x) > abs(v.y) * 1.2
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            otherGestureRecognizer is UIPanGestureRecognizer
        }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        Coordinator()
    }

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let pan = UIPanGestureRecognizer()
        pan.delegate = context.coordinator
        pan.cancelsTouchesInView = false
        return pan
    }

    func updateUIGestureRecognizer(_ recognizer: UIPanGestureRecognizer, context: Context) {}

    func handleUIGestureRecognizerAction(_ recognizer: UIPanGestureRecognizer, context: Context) {
        guard recognizer.state == .ended else { return }
        let tx = recognizer.translation(in: recognizer.view).x
        let vx = recognizer.velocity(in: recognizer.view).x
        // Far or fast enough.
        if tx < -48 || vx < -320 {
            onStep(1)
        } else if tx > 48 || vx > 320 {
            onStep(-1)
        }
    }
}
