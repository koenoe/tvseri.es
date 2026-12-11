import SwiftUI

/// The Library's one menu button, the same control in the same place in
/// every pose (owner, 10 Dec): leading on the page's top bar, as Mail's, and
/// never with the page's actions. Open wide it closes the sidebar for the
/// page's room and reopens it; held tall and closed it slides the menu over
/// the page and away. The app's own button, not the system's sidebar
/// toggle: the system's sat at the right held tall, and a fold writes the
/// split view's visibility while only the viewer may move the menu. The
/// split view animates the column change itself.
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
    /// The button as its toolbar item: leading, and kept in the horizontal
    /// top bar (iOS 27.1, iPhone Duo): the Duo moves a page's items into its
    /// vertical bar at the right, where the button would sit with the page's
    /// actions (owner, 10 Dec: never).
    static var item: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { LibraryPanelButton() }
            .axisBehavior(.horizontalOnly)
    }
}
