import SwiftUI

extension Pose {
    /// The Spotlight's height: 470 closed, 500 held tall, 560 open wide.
    var spotlightHeight: CGFloat {
        switch self {
        case .closed: 470
        case .tall: 500
        case .wide: 560
        }
    }

    /// The words' and the dots' distance from the Spotlight's foot: 24,
    /// 28 (the tall board's own, off the scale), 32.
    var spotlightFoot: CGFloat {
        switch self {
        case .closed: Spacing.s24
        case .tall: 28
        case .wide: Spacing.s32
        }
    }
}

extension Pose {
    /// The words' column: 338 closed, 541 held tall, 560 open wide.
    var spotlightWordsWidth: CGFloat {
        switch self {
        case .closed: 338
        case .tall: 541
        case .wide: 560
        }
    }

    /// Title art's box: 156 × 70, 214 × 96, 232 × 104.
    var spotlightLogo: CGSize {
        switch self {
        case .closed: CGSize(width: 156, height: 70)
        case .tall: CGSize(width: 214, height: 96)
        case .wide: CGSize(width: 232, height: 104)
        }
    }
}
