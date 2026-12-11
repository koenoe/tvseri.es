import SwiftUI

/// The Library's one menu button, the same control in the same place in
/// every pose: leading on the page's top bar, as Mail's, and never with the
/// page's actions. Open wide it closes the sidebar for the page's room and
/// reopens it; held tall and closed it slides the menu over the page and
/// away. The app's own button, not the system's sidebar toggle: the
/// system's sat at the right held tall, and a fold writes the split view's
/// visibility while only the viewer may move the menu. The button animates
/// the change (none under Reduce Motion), so the column and the overlays
/// move with it.
struct LibraryPanelButton: View {
    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let shown = navigation.menuShown
        Button {
            withAnimation(reduceMotion ? nil : .default) {
                navigation.toggleMenu()
            }
        } label: {
            Label(shown ? .libraryPanelHide : .libraryPanelShow, glyph: .panelLeft22, bold: legibility == .bold)
        }
        .accessibilityIdentifier("side-panel-toggle")
        .sensoryFeedback(.selection, trigger: shown)
    }
}

extension LibraryPanelButton {
    /// The button as its toolbar item, leading in every pose, never with
    /// the page's actions. Open wide it tops the sidebar while the sidebar
    /// shows and the page's bar while it's away; held tall the sliding
    /// menu's bar carries it too, over the page's (owner, 11 Dec: the
    /// toggle inside the menu, at its top leading corner). The Duo moves a
    /// page's items into its vertical bar at the right: the button is kept
    /// in the horizontal top bar, apart from them. A horizontal-only item
    /// isn't shown where no horizontal bar is (`UIBarButtonItem.AxisBehavior`),
    /// so a member's page keeps its bar from minimizing
    /// (`MemberLibraryColumns`).
    static func item(isHidden: Bool = false) -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { LibraryPanelButton() }
            .axisBehavior(.horizontalOnly)
            .tabHidden(isHidden)
    }
}

/// Open wide, the page's bar while the sidebar beside it holds the menu
/// button. An empty bar collapses, and UIKit moves the page by the bar's
/// height in one frame, never with the column (11 Dec): this holds the
/// bar's height with nothing drawn, out of reach and unread, and the page
/// reaches up to the sidebar's bar by its own top room instead
/// (`LibraryPageTop`), a SwiftUI layout change that rides the sidebar's
/// animation. It also lets the identity pill fade before its item leaves
/// (`LibraryPillStep`) without moving the page.
private struct LibraryBarHold: View {
    var body: some View {
        Color.clear
            .frame(width: 1, height: 1)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

extension LibraryPanelButton {
    /// The bar's hold (`LibraryBarHold`), shown while the menu button is
    /// away: mounted in every pose and switched, never inserted.
    static func barHold(isHidden: Bool) -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { LibraryBarHold() }
            .sharedBackgroundVisibility(.hidden)
            .axisBehavior(.horizontalOnly)
            .tabHidden(isHidden)
    }
}
