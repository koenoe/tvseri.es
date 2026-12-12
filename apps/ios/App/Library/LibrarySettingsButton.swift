import SwiftUI

/// Your Settings, at the top trailing corner of the menu's card, level with
/// the menu button at its leading one (owner, 11 Dec), never with a page's
/// actions and kept out of the Duo's vertical bar. Yours alone: a member's
/// menu has none, and signed out the Library screen has its own
/// (`SignedOutScreen`).
struct LibrarySettingsButton: View {
    @Environment(\.openSettings) private var openSettings
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button { openSettings() } label: {
            Label(.settings, glyph: .settings22, bold: legibility == .bold)
        }
        .accessibilityIdentifier("library-settings")
    }
}

/// Closed, the sliding menu's own bar holds Settings as a bar item.
struct LibrarySettingsItem: ToolbarContent {
    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) { LibrarySettingsButton() }
            .axisBehavior(.horizontalOnly)
    }
}

/// Open wide beside the sidebar and held tall over the page, the menu shares
/// the page's one bar, and Settings is a real item of that bar, after the
/// menu button and a clear gap, so it keeps the system's glass and its taps
/// (a circle drawn on the card under the bar was neither: owner, 11 Dec,
/// its place is a design choice). The gap puts it where the menu's own bar
/// put it, level with the menu button at the menu's top trailing corner.
enum LibrarySettingsCorner {
    /// The bar's inset from the window's leading edge to the menu button,
    /// mirrored from the menu's trailing edge to Settings.
    static let inset: CGFloat = 24
    /// A bar item's glass circle.
    static let circle: CGFloat = 40
    /// The bar's own space either side of an item that shares no glass
    /// with its neighbours (measured on iOS 27.1).
    static let itemSpacing: CGFloat = 16

    /// The clear item's width for a menu `column` wide: the column less the
    /// two circles, their insets and the bar's spacing either side of it.
    static func gap(column: CGFloat) -> CGFloat {
        column - 2 * inset - 2 * circle - 2 * itemSpacing
    }

    /// The gap and Settings, leading after the menu button; hidden with the
    /// menu, and on a member's Library.
    @ToolbarContentBuilder
    static func items(column: CGFloat, isHidden: Bool) -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            Color.clear
                .frame(width: gap(column: column), height: circle)
                .accessibilityHidden(true)
                .allowsHitTesting(false)
        }
        .sharedBackgroundVisibility(.hidden)
        .axisBehavior(.horizontalOnly)
        .tabHidden(isHidden)
        ToolbarItem(placement: .topBarLeading) { LibrarySettingsButton() }
            .axisBehavior(.horizontalOnly)
            .tabHidden(isHidden)
    }
}
