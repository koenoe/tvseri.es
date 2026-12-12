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
    /// The button as its toolbar item, leading on the page's bar in every
    /// pose, never with the page's actions: open wide over the sidebar's
    /// top leading corner while the sidebar shows (owner, 11 Dec: the
    /// toggle inside the menu); closed the sliding menu's own bar carries
    /// it too. The Duo moves a
    /// page's items into its vertical bar at the right: the button is kept
    /// in the horizontal top bar, apart from them. A horizontal-only item
    /// isn't shown where no horizontal bar is (`UIBarButtonItem.AxisBehavior`),
    /// so a Library's page keeps its bar from minimizing
    /// (`LibraryShownPage`).
    static func item() -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { LibraryPanelButton() }
            .axisBehavior(.horizontalOnly)
            .tabHidden(false)
    }
}
