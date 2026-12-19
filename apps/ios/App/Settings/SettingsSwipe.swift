import SwiftUI
import UIKit

/// Back from the window's leading edge within Settings' one page, where the
/// stack's own swipe would leave Settings altogether (`NavigationPopLock`).
struct SettingsEdgeSwipe: UIGestureRecognizerRepresentable {
    /// Asked as a finger starts, never read by a body
    let isOurs: () -> Bool
    /// How far across, 0 to 1
    let onMove: (CGFloat) -> Void
    /// Let go: whether it goes back
    let onEnd: (Bool) -> Void

    func makeUIGestureRecognizer(context: Context) -> UIScreenEdgePanGestureRecognizer {
        let pan = UIScreenEdgePanGestureRecognizer()
        pan.edges = .left
        pan.delegate = context.coordinator
        return pan
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Starts { Starts(isOurs: isOurs) }

    func updateUIGestureRecognizer(_ pan: UIScreenEdgePanGestureRecognizer, context: Context) {
        context.coordinator.isOurs = isOurs
    }

    @MainActor
    final class Starts: NSObject, UIGestureRecognizerDelegate {
        var isOurs: () -> Bool

        init(isOurs: @escaping () -> Bool) { self.isOurs = isOurs }

        func gestureRecognizerShouldBegin(_ pan: UIGestureRecognizer) -> Bool { isOurs() }
    }

    func handleUIGestureRecognizerAction(_ pan: UIScreenEdgePanGestureRecognizer, context: Context) {
        let width = max(1, pan.view?.bounds.width ?? 1)
        let across = pan.translation(in: pan.view).x / width
        switch pan.state {
        case .changed:
            onMove(across)
        case .ended:
            // Where it would come to rest, as the system's own
            onEnd(across + 0.15 * pan.velocity(in: pan.view).x / width > 0.5)
        case .cancelled, .failed:
            onEnd(false)
        default:
            break
        }
    }
}

/// A section under the finger
struct SettingsSwiped: ViewModifier {
    let by: CGFloat

    func body(content: Content) -> some View {
        content.visualEffect { [by] view, proxy in
            view.offset(x: by * proxy.size.width).opacity(1 - by)
        }
    }
}

/// The list while a section covers it: off the leading edge, back in as the
/// section leaves
struct SettingsCovered: ViewModifier {
    let isCovered: Bool
    let swipe: CGFloat
    let reduceMotion: Bool

    func body(content: Content) -> some View {
        let away = isCovered ? 1 - swipe : 0
        let slides = !reduceMotion
        content.visualEffect { view, proxy in
            view.offset(x: slides ? -away * proxy.size.width : 0).opacity(1 - away)
        }
    }
}
