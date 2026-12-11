import SwiftUI

extension EnvironmentValues {
    /// Open wide, the sidebar (the menu) sits beside the page, so the
    /// page has the narrower column: grids go three across, not four.
    @Entry var librarySidebarBeside = false
    /// Open wide beside your Library's sidebar, the page's own bar is empty
    /// (the menu button and Settings top the sidebar): the page reaches up
    /// so its first line sits level with the sidebar's bar (`LibraryPageTop`).
    /// Never a member's: their page sits under the bar of the stack it's on.
    @Entry var libraryPageLevelWithBar = false
    /// Whose Library the pages show: yours (the tab), or a member's pushed
    /// on the viewer's stack (false). Known before any answer, so a
    /// member's first frame never shows your actions. A viewer-only action
    /// (Select and its bulk bar, Edit, Settings, Find people) is absent on
    /// a member's, never disabled; the viewer's own marks on tiles stay.
    @Entry var libraryIsOwner = true
}
