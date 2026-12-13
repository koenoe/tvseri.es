import Core
import SwiftUI

extension EnvironmentValues {
    /// Open wide, the sidebar (the menu) sits beside the page, so the
    /// page has the narrower column: grids go three across, not four.
    @Entry var librarySidebarBeside = false
    /// Open wide beside a Library's sidebar, yours or a member's, the page
    /// reaches up so its first line sits level with the sidebar's bar
    /// (`LibraryPageTop`). Set only by `LibraryShownPage`.
    @Entry var libraryPageLevelWithBar = false
    /// Whose Library the pages show: yours (the tab), or a member's pushed
    /// on the viewer's stack (false). Known before any answer, so a
    /// member's first frame never shows your actions. A viewer-only action
    /// (Select and its bulk bar, Edit, Settings, Find people) is absent on
    /// a member's, never disabled; the viewer's own marks on tiles stay.
    @Entry var libraryIsOwner = true
}

/// The Library's shown page as both containers lay it out, yours (the split
/// view's detail) and a member's (`LibraryColumns`): the one place that
/// decides what a page gets from beside a sidebar, so the two can't drift
/// (owner, 11 Dec: a member's Calendar title sat 68 pt under yours).
struct LibraryShownPage: View {
    let destination: LibraryDestination
    let session: ProfileSession
    /// Open wide, the Library's sidebar beside the page.
    let sidebarBeside: Bool

    var body: some View {
        LibraryDestinationView(destination: destination, session: session)
            .id(destination)
            // Its own host, under the keyboard.
            .ignoresSafeArea(.keyboard)
            .environment(\.librarySidebarBeside, sidebarBeside)
            .environment(\.libraryPageLevelWithBar, sidebarBeside)
            // No edge beside the sidebar: the page's first line sits level
            // with the bar and stays crisp (owner, 12 Dec).
            .libraryTopBar(edgeHidden: sidebarBeside)
            // The bar's menu button and identity pill stay while the page
            // scrolls (owner, 11 Dec): a minimized bar took them away.
            .toolbarMinimizationBehavior(.never, for: .navigationBar)
    }
}

extension View {
    /// The Library's top bar, over a page or your closed menu: no backdrop,
    /// and a Slack-style soft progressive blur at its edge as the rows
    /// scroll under it, no hard cutoff (owner, 12 Dec). `edgeHidden` drops
    /// the edge too.
    func libraryTopBar(edgeHidden: Bool = false) -> some View {
        scrollEdgeEffectStyle(.soft, for: .top)
            .scrollEdgeEffectHidden(edgeHidden, for: .top)
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
    }
}
