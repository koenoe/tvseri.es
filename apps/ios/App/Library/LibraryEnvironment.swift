import SwiftUI

extension EnvironmentValues {
    /// Open wide the split view's sidebar holds a page's panel, so the page
    /// draws no sliding panel or toggle of its own (`librarySidePanel`).
    @Entry var librarySidebarHostsPanel = false
    /// Whose Library the pages show: yours (the tab), or a member's opened
    /// over the viewer's context (false). Known before any answer, so a
    /// member's first frame never shows your actions. A viewer-only action
    /// (Select and its bulk bar, Edit, Settings, Find people) is absent on
    /// a member's, never disabled; the viewer's own marks on tiles stay.
    @Entry var libraryIsOwner = true
}
