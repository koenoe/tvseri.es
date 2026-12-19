import SwiftUI

/// Settings' page as its passes' room. From the window's top: an opened
/// pass's page covers it whole, under the bars.
struct PassRoom: Equatable {
    /// The page's safe area: the bar at the top, the Duo's at its side, the
    /// home indicator
    var bleed = EdgeInsets()
    /// The passes' side margin within it
    var side = 24.0
    /// The window's height
    var height = 678.0
    /// Open wide: the opened pass at the left, its blocks beside it
    var isBeside = false

    /// Open wide: a pass's width in the stack and opened, where it stands
    /// and where its blocks begin
    static let besideWidth = 411.0
    static let besideLeft = 32.0
    static let blocksLeft = 483.0

    /// From the window's trailing edge to the blocks; open wide beside the
    /// Duo's bar, whose own room is most of it, 8
    var pageTrailing: Double { bleed.trailing + (isBeside && bleed.trailing > 0 ? Spacing.s8 : side) }

    /// Where an opened pass's page starts: right under the bar, open wide
    /// too, where it's empty but takes the touches
    var openTop: Double { bleed.top + Spacing.s8 }
    var foot: Double { height }
}

extension EnvironmentValues {
    /// Settings' passes on the move; nil where a pass opens nothing (the
    /// welcome)
    @Entry var passFlight: PassFlightDriver?
    /// The room Settings' passes move in (`PassStage`)
    @Entry var passRoom = PassRoom()
}
