import SwiftUI

/// Open wide, the button that puts the Library's sidebar away for the page's
/// full width and brings it back (owner, 10 Dec). It sits on the page's bar
/// in both states, so it never changes place when the sidebar goes. The app's own
/// button, not the system's sidebar toggle: a fold writes the split view's
/// visibility, and only the viewer may move the panel.
struct LibraryPanelButton: View {
    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let hidden = navigation.panelHiddenWide
        Button {
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.3)) {
                navigation.togglePanel()
            }
        } label: {
            Label(hidden ? .libraryPanelShow : .libraryPanelHide, glyph: .panelLeft22, bold: legibility == .bold)
        }
        .sensoryFeedback(.selection, trigger: hidden)
    }
}
