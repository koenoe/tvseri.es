import SwiftUI

/// The finger on an opened or moving pass: a pan on Settings' whole room.
/// It stops a moving pass as it lands, takes an open one only from the top
/// of its page and only downwards, and leaves every other touch to the
/// scroll, which waits for that answer.
struct PassPull: UIGestureRecognizerRepresentable {
    let flight: PassFlightDriver?

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        Coordinator()
    }

    func makeUIGestureRecognizer(context: Context) -> Pan {
        let pan = Pan()
        pan.maximumNumberOfTouches = 1
        pan.delegate = context.coordinator
        context.coordinator.flight = flight
        pan.flight = flight
        return pan
    }

    func updateUIGestureRecognizer(_ pan: Pan, context: Context) {
        context.coordinator.flight = flight
        pan.flight = flight
    }

    func handleUIGestureRecognizerAction(_ pan: Pan, context: Context) {
        guard let flight else { return }
        let way = flight.along(pan.translation(in: pan.view))
        switch pan.state {
        case .began:
            // From where it's taken: the way to being a pan isn't a pull
            pan.start = way
            flight.pullBegan()
        case .changed:
            flight.pulled(by: way - pan.start)
        case .ended, .cancelled:
            flight.pullEnded(by: way - pan.start, speed: pan.state == .ended ? flight.along(pan.velocity(in: pan.view)) : 0)
        default:
            break
        }
    }

    final class Pan: UIPanGestureRecognizer {
        weak var flight: PassFlightDriver?
        var start: CGFloat = 0

        override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
            super.touchesBegan(touches, with: event)
            flight?.touched()
        }

        override func reset() {
            super.reset()
            flight?.untouched()
        }
    }

    @MainActor
    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        weak var flight: PassFlightDriver?

        func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            flight?.isOpenOrMoving ?? false
        }

        func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
            guard let pan = recognizer as? Pan else { return false }
            return flight?.takes(pan.velocity(in: pan.view)) ?? false
        }

        /// The page's scroll, and the sheet's own pull, wait for the answer
        func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool {
            other is UIPanGestureRecognizer && flight?.mayTake ?? false
        }
    }
}
