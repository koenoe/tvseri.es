import Foundation

/// Which touches on the season line mark (owner, 12 Dec: scrolling the
/// series page marked episodes by accident). The line sits in the page's
/// scroll, so a touch there is as often a scroll as a press:
///
/// - A tap marks only when no scroll took part in it: it didn't start on a
///   moving page (a tap that stops a fling, which UIKit's own controls
///   swallow) and the page didn't move under it (a slow scroll whose finger
///   lifts still).
/// - A drag paints only when it is clearly level: its axis is fixed once,
///   on the first `lockDistance` points, at most `steepest` degrees from
///   horizontal, and on a page that wasn't moving. Anything steeper is the
///   page's scroll for the rest of the gesture, whichever way it turns.
public enum SeasonLineGesture {
    /// How far the finger moves before the drag's axis is fixed.
    public static let lockDistance: Double = 10
    /// The steepest a paint may start, in degrees from horizontal.
    public static let steepest: Double = 20
    /// How far the page may move under a lifted finger for it still to be a
    /// tap: a scroll moved it further.
    public static let stillness: Double = 2

    public enum Axis: Equatable, Sendable {
        /// The finger hasn't moved `lockDistance` yet.
        case undecided
        /// A level drag: it paints a run.
        case paint
        /// The page's: it never paints, however it turns later.
        case scroll
    }

    /// The scroll a touch took part in, from the scroll views under it.
    public struct ScrollTouch: Equatable, Sendable {
        /// A scroll under the touch was moving (dragged or gliding) as it began.
        public var beganOnMovingScroll: Bool
        /// The furthest a scroll under the touch has moved since it began, in points.
        public var scrolled: Double

        public init(beganOnMovingScroll: Bool, scrolled: Double) {
            self.beganOnMovingScroll = beganOnMovingScroll
            self.scrolled = scrolled
        }

        /// The touch is (part of) a scroll.
        public var isScroll: Bool { beganOnMovingScroll || scrolled > SeasonLineGesture.stillness }
    }

    /// The drag's axis after the finger moved (`dx`, `dy`) from where it
    /// began. Decided once and kept.
    public static func axis(_ current: Axis, dx: Double, dy: Double, touch: ScrollTouch?) -> Axis {
        guard current == .undecided else { return current }
        guard hypot(dx, dy) >= lockDistance else { return .undecided }
        if touch?.beganOnMovingScroll == true { return .scroll }
        let degrees = atan2(abs(dy), abs(dx)) * 180 / .pi
        return degrees <= steepest ? .paint : .scroll
    }

    /// A lifted tap marks: no scroll took part in it. A press with no touch
    /// (VoiceOver, Full Keyboard Access) always does.
    public static func tapMarks(_ touch: ScrollTouch?) -> Bool {
        !(touch?.isScroll ?? false)
    }
}
