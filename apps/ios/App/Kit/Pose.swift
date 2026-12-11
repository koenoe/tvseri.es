import SwiftUI

/// The Duo's three ways of being held, from the window's size (TOKENS.md,
/// grid per pose): closed (466), open tall (669), open wide (951). A window
/// wider than it is tall is laid out wide, so the closed display turned on
/// its side (678 × 466) gets the landscape layout rather than a portrait
/// one whose art outruns the screen.
nonisolated enum Pose: Equatable {
    case closed, tall, wide

    init(_ size: CGSize) {
        self = switch size.width {
        case 768...: .wide
        case _ where size.width > size.height: .wide
        case 560...: .tall
        default: .closed
        }
    }

    /// The gap between sections: 64 open wide, 48 otherwise.
    var sectionGap: CGFloat { self == .wide ? Spacing.s64 : Spacing.s48 }

    /// The gutter between tiles: 16 open wide, 12 otherwise.
    var gutter: CGFloat { self == .wide ? Spacing.s16 : Spacing.s12 }

    /// A person's portrait beside their name (112 × 150, 12 round) is this
    /// many times that open wide, so it runs from the name's cap height to
    /// the last of three fact lines under a one-line name, and the two read
    /// as one block (11 Dec): 147 pt from the display face's caps to the
    /// role line's foot.
    var personPortraitScale: CGFloat { self == .wide ? 0.98 : 1 }
}

extension EnvironmentValues {
    /// The window's pose, set once at the app's root (`windowLayout()`).
    @Entry var pose = Pose.closed
}

nonisolated extension Spacing {
    /// The fold band: content split in two panes leaves it empty.
    static let foldGap: CGFloat = s40
}
