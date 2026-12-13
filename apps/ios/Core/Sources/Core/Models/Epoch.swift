import Foundation

public extension Date {
    /// The instant an answer carries (epoch ms).
    init(epochMs: Double) {
        self.init(timeIntervalSince1970: epochMs / 1000)
    }

    /// The instant as an answer carries it: epoch ms, a whole number (a
    /// fractional one is a float's rounding, not a moment).
    var epochMs: Int {
        Int((timeIntervalSince1970 * 1000).rounded())
    }
}
