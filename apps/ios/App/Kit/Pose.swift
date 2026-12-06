import SwiftUI

/// The Duo's three ways of being held, from the window's width (TOKENS.md,
/// grid per pose): closed (466), open tall (669), open wide (951).
enum Pose: Equatable {
    case closed, tall, wide

    init(width: CGFloat) {
        self = switch width {
        case 768...: .wide
        case 560...: .tall
        default: .closed
        }
    }

    /// The gap between sections: 64 open wide, 48 otherwise.
    var sectionGap: CGFloat { self == .wide ? 64 : 48 }

    /// The gutter between tiles: 16 open wide, 12 otherwise.
    var gutter: CGFloat { self == .wide ? 16 : 12 }
}

extension EnvironmentValues {
    /// The window's pose, set once at the series page's root.
    @Entry var pose = Pose.closed
    /// The fold's x in global coordinates (the window's middle), so content
    /// split in two panes meets in the 40 pt band over it.
    @Entry var foldX: CGFloat = 0
}

nonisolated extension Spacing {
    /// The fold band: content split in two panes leaves it empty.
    static let foldGap: CGFloat = 40
}
