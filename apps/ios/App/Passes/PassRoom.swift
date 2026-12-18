import SwiftUI

/// The card's or sheet's room: how far an opened pass's page runs past
/// Settings' own edges (closed, the whole window, behind the bar too), and
/// where things stand in it. From the page's top.
struct PassRoom: Equatable {
    var bleed = EdgeInsets()
    /// Settings' header, above the list
    var header = 60.5
    /// The passes' side margin inside Settings' card or sheet
    var side = 24.0
    /// The page's height, bled
    var height = 678.0
    /// The opened bar's top
    var barTop = 10.0
    /// Open wide: the opened pass at the left, its blocks beside it
    var isBeside = false
    /// The Duo's side bar, with the clock, stays in sight beside the page,
    /// closed and open wide
    var keepsBar = false

    /// Open wide: a pass's width in the stack and opened, where it stands
    /// and where its blocks begin
    static let besideWidth = 411.0
    static let besideLeft = 32.0
    static let blocksLeft = 483.0

    /// How far a page runs past Settings' edges: all the way, or to the
    /// side bar
    var pageBleed: EdgeInsets {
        EdgeInsets(top: bleed.top, leading: bleed.leading, bottom: bleed.bottom, trailing: keepsBar ? 0 : bleed.trailing)
    }

    /// From the page's trailing edge to the bar's button and the blocks;
    /// open wide beside the side bar, whose own room is most of it, 8
    var pageTrailing: Double { isBeside && keepsBar ? Spacing.s8 : pageBleed.trailing + side }

    /// 20 under the bar's 44
    var openTop: Double { barTop + 44 + 20 }
    var foot: Double { height }
    /// How far the header's circles move to the opened bar's line
    var barLift: Double { barTop - (bleed.top + 8) }
}

extension EnvironmentValues {
    /// Settings' passes on the move; nil where a pass opens nothing (the
    /// welcome)
    @Entry var passFlight: PassFlightDriver?
    /// How far the closed card is from the window's edges on each side, its
    /// grabber included: what covers the whole screen from inside it runs
    /// this far out
    @Entry var cardBleed: EdgeInsets?
    /// The room Settings' passes move in (`PassStage`)
    @Entry var passRoom = PassRoom()
}
