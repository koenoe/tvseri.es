import SwiftUI
import UIKit

/// The press that drags one of the member's services: from the grip at
/// once (`hold` 0, as iOS's own reorder control), from anywhere on the row
/// after a touch and hold (the system's lift). A UIKit long press, so a
/// swipe that moves first still scrolls the page or closes the card, and
/// one that held first wins over both. Reports how far the row has come
/// down its list, the page's scrolling included, and scrolls the page while
/// the finger rests near its top or bottom edge.
///
/// SwiftUI hangs every such recognizer on the hosting view, so each sees
/// touches anywhere on the page: it begins only for a touch inside `size`,
/// the view it is attached to.
struct ServiceDragGesture: UIGestureRecognizerRepresentable {
    let hold: TimeInterval
    let size: CGSize
    let onLift: () -> Void
    let onMove: (_ translation: CGFloat) -> Void
    let onDrop: (_ cancelled: Bool) -> Void

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        Coordinator(converter: converter)
    }

    func makeUIGestureRecognizer(context: Context) -> UILongPressGestureRecognizer {
        let press = UILongPressGestureRecognizer()
        press.minimumPressDuration = hold
        // Held on the row, a finger that strays further is scrolling.
        press.allowableMovement = hold > 0 ? 10 : .greatestFiniteMagnitude
        press.delegate = context.coordinator
        context.coordinator.size = size
        return press
    }

    func updateUIGestureRecognizer(_ recognizer: UILongPressGestureRecognizer, context: Context) {
        context.coordinator.onMove = onMove
        context.coordinator.size = size
    }

    func handleUIGestureRecognizerAction(_ recognizer: UILongPressGestureRecognizer, context: Context) {
        let coordinator = context.coordinator
        coordinator.onMove = onMove
        switch recognizer.state {
        case .began:
            coordinator.begin(recognizer)
            onLift()
        case .changed:
            coordinator.report()
        case .ended:
            coordinator.end()
            onDrop(false)
        case .cancelled, .failed:
            coordinator.end()
            onDrop(true)
        default:
            break
        }
    }

    @MainActor
    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var onMove: (CGFloat) -> Void = { _ in }
        var size: CGSize = .zero
        private let converter: CoordinateSpaceConverter
        private weak var recognizer: UIGestureRecognizer?
        private weak var scroll: UIScrollView?
        private var startY: CGFloat = 0
        private var startOffset: CGFloat = 0
        private var link: CADisplayLink?

        init(converter: CoordinateSpaceConverter) {
            self.converter = converter
        }

        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            CGRect(origin: .zero, size: size).contains(converter.localLocation)
        }

        func begin(_ recognizer: UIGestureRecognizer) {
            self.recognizer = recognizer
            let window = recognizer.view?.window
            startY = recognizer.location(in: window).y
            scroll = Self.scrollView(under: recognizer, in: window)
            startOffset = scroll?.contentOffset.y ?? 0
            let link = CADisplayLink(target: self, selector: #selector(tick))
            link.add(to: .main, forMode: .common)
            self.link = link
        }

        func end() {
            link?.invalidate()
            link = nil
            recognizer = nil
        }

        /// The finger's travel in the window plus the page's own since the
        /// lift: where the row is in its list.
        func report() {
            guard let recognizer else { return }
            let y = recognizer.location(in: recognizer.view?.window).y
            let scrolled = (scroll?.contentOffset.y ?? 0) - startOffset
            onMove(y - startY + scrolled)
        }

        /// Near an edge of the page's visible part, scroll towards it: up
        /// to about 10 points a frame at the very edge, none 64 in.
        @objc private func tick() {
            guard let recognizer, let scroll else { return }
            let finger = recognizer.location(in: scroll).y - scroll.contentOffset.y
            let visible = scroll.bounds.height
            let zone: CGFloat = 64
            let speed: CGFloat = if finger < zone {
                -(zone - max(finger, 0)) / zone * 10
            } else if finger > visible - zone {
                (finger - (visible - zone)) / zone * 10
            } else {
                0
            }
            guard speed != 0 else { return }
            let top = -scroll.adjustedContentInset.top
            let bottom = max(top, scroll.contentSize.height + scroll.adjustedContentInset.bottom - visible)
            let next = min(max(scroll.contentOffset.y + speed, top), bottom)
            guard next != scroll.contentOffset.y else { return }
            scroll.contentOffset.y = next
            report()
        }

        /// The scroll view the press sits in: the nearest one above the
        /// view under the finger.
        private static func scrollView(under recognizer: UIGestureRecognizer, in window: UIWindow?) -> UIScrollView? {
            guard let window else { return nil }
            var view = window.hitTest(recognizer.location(in: window), with: nil)
            while let current = view {
                if let scroll = current as? UIScrollView, scroll.isScrollEnabled { return scroll }
                view = current.superview
            }
            return nil
        }
    }
}
