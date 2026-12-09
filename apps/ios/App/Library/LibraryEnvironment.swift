import SwiftUI

extension EnvironmentValues {
    /// Open wide the split view's sidebar holds a page's panel, so the page
    /// draws no sliding panel or toggle of its own (`librarySidePanel`).
    @Entry var librarySidebarHostsPanel = false
}
