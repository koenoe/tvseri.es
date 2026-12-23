import SwiftUI
import UIKit

/// The finger on What to binge's slider: a level drag moves the knob, any
/// other is the page's. SwiftUI hangs the recogniser on the hosting view, so
/// it takes only a touch that lands inside `size`.
struct BingeWallPan: UIGestureRecognizerRepresentable {
    let size: CGSize
    /// Down on it: a knob on its way stops.
    let onTouch: () -> Void
    let onBegin: () -> Void
    let onMove: (_ across: CGFloat) -> Void
    /// Let go at `speed` points a second; 0 when the system took it away.
    let onEnd: (_ speed: CGFloat) -> Void
    /// Every touch gone, whether it dragged or not.
    let onLeave: () -> Void

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        Coordinator(converter: converter, size: size)
    }

    func makeUIGestureRecognizer(context: Context) -> Pan {
        let pan = Pan()
        pan.maximumNumberOfTouches = 1
        pan.delegate = context.coordinator
        pan.onTouch = onTouch
        pan.onLeave = onLeave
        return pan
    }

    func updateUIGestureRecognizer(_ pan: Pan, context: Context) {
        context.coordinator.size = size
        pan.onTouch = onTouch
        pan.onLeave = onLeave
    }

    func handleUIGestureRecognizerAction(_ pan: Pan, context: Context) {
        let across = pan.translation(in: pan.view).x
        switch pan.state {
        case .began:
            // The way to being a drag moves nothing: the knob starts from here.
            pan.start = across
            onBegin()
        case .changed:
            onMove(across - pan.start)
        case .ended:
            onEnd(pan.velocity(in: pan.view).x)
        case .cancelled, .failed:
            onEnd(0)
        default:
            break
        }
    }

    final class Pan: UIPanGestureRecognizer {
        var onTouch: () -> Void = {}
        var onLeave: () -> Void = {}
        var start: CGFloat = 0

        override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
            super.touchesBegan(touches, with: event)
            onTouch()
        }

        override func reset() {
            super.reset()
            onLeave()
        }
    }

    @MainActor
    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        private let converter: CoordinateSpaceConverter
        var size: CGSize

        init(converter: CoordinateSpaceConverter, size: CGSize) {
            self.converter = converter
            self.size = size
        }

        func gestureRecognizer(_: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            CGRect(origin: .zero, size: size).contains(converter.convert(globalPoint: touch.location(in: nil), to: .local))
        }

        func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
            guard let pan = recognizer as? UIPanGestureRecognizer else { return false }
            let speed = pan.velocity(in: pan.view)
            return abs(speed.x) > abs(speed.y)
        }

        /// The page's scroll waits to hear whose the drag is.
        func gestureRecognizer(_: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool {
            other is UIPanGestureRecognizer
        }
    }
}
