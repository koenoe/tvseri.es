import SwiftUI

/// Your Settings as the menu's own bar item (owner, 11 Dec: a native glass
/// button at the menu card's top trailing corner, on the menu button's
/// row): open wide and held tall on the split view's sidebar column, closed
/// on the sliding menu's own bar, never with a page's actions and kept out
/// of the Duo's vertical bar as the menu button is. Yours alone: a
/// member's menu has none, and signed out the Library screen has its own
/// (`SignedOutScreen`).
struct LibrarySettingsItem: ToolbarContent {
    @Environment(\.openSettings) private var openSettings
    @Environment(\.legibilityWeight) private var legibility

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button { openSettings() } label: {
                Label(.settings, glyph: .settings22, bold: legibility == .bold)
            }
            .accessibilityIdentifier("library-settings")
        }
        .axisBehavior(.horizontalOnly)
    }
}
