import Foundation

/// A critically damped spring, response 0.42 s, solved per frame, so its
/// value and speed are always at hand for a finger that catches it: a pass
/// between its stack (0) and opened (1), a wall of What to binge between
/// its lengths, a picture of it between its tile and the whole wall.
public struct SettleSpring: Equatable, Sendable {
    public var value: Double
    /// Of the way from 0 to 1, a second.
    public var velocity = 0.0
    public var target: Double

    static let omega = 2 * Double.pi / 0.42

    public init(at value: Double, target: Double) {
        self.value = value
        self.target = target
    }

    public var atRest: Bool { value == target && velocity == 0 }

    /// What's left of the way is a point or three, and slow
    var isLanding: Bool { abs(value - target) < 0.005 && abs(velocity) < 0.1 }

    public mutating func step(_ seconds: Double) {
        let off = value - target
        let push = velocity + Self.omega * off
        let decay = exp(-Self.omega * seconds)
        value = target + (off + push * seconds) * decay
        velocity = (velocity - Self.omega * push * seconds) * decay
        if abs(value - target) < 0.0007, abs(velocity) < 0.02 {
            value = target
            velocity = 0
        }
    }
}
