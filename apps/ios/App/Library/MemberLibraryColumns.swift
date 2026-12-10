import Core
import SwiftUI

/// A member's Library held tall and open wide, a page on the viewer's
/// stack (`MemberLibraryScreen`), laid out by the split view's rules
/// (`LibraryNavigation`): open wide their menu, or a page's panel, beside
/// the page until the panel button puts it away; held tall the page fills
/// the screen and the menu slides over it from the leading button, picking
/// a page putting it away. The same menu, panels, pages and surface as your
/// Library's split view, which can't be pushed. The leading edge is the
/// system's Back swipe here, so the menu opens from its button alone.
struct MemberLibraryColumns: View {
    let navigation: LibraryNavigation
    let session: ProfileSession
    let facts: LibraryMenuFacts
    let layout: LibraryNavigation.Layout
    let actions: LibraryProfileActions

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let beside = layout == .sideBySide && navigation.visibility(in: layout) == .all
        let over = navigation.isMenuOverPage
        HStack(spacing: 0) {
            if beside {
                sidebar
                    .frame(width: LibrarySidebarSurface.systemSidebarWidth)
                    .transition(reduceMotion ? .opacity : .move(edge: .leading))
            }
            LibraryDestinationView(destination: navigation.shown, session: session)
                .id(navigation.shown)
                .environment(\.librarySidebarHostsPanel, navigation.sidebarShowsPanel(in: layout))
                .frame(maxWidth: .infinity)
        }
        // The menu over the page is the one thing in reach (as the split
        // view's overlay): VoiceOver stays in it, and escape closes it.
        .accessibilityHidden(over)
        .overlay {
            if over {
                Color.black.opacity(0.45)
                    .ignoresSafeArea()
                    .onTapGesture { closeMenu() }
                    .accessibilityHidden(true)
                    .transition(.opacity)
            }
        }
        .overlay(alignment: .leading) {
            if over {
                sidebar
                    .frame(width: LibrarySidebarSurface.slideOverColumn)
                    .frame(maxHeight: .infinity)
                    .shadow(color: .black.opacity(0.45), radius: 24, x: 8)
                    .transition(reduceMotion ? .opacity : .move(edge: .leading))
                    .accessibilityAddTraits(.isModal)
                    .accessibilityAction(.escape) { closeMenu() }
            }
        }
        .animation(reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28), value: over)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                if layout == .sideBySide {
                    LibraryPanelButton()
                } else {
                    menuButton(open: over)
                }
            }
            actions
        }
        .sensoryFeedback(.selection, trigger: over)
    }

    /// Their menu, or the shown page's panel, on the sidebar's surface.
    private var sidebar: some View {
        Group {
            if navigation.sidebarShowsPanel(in: layout) {
                LibrarySidebarPanel(session: session, destination: navigation.shown)
            } else {
                LibraryMenu(session: session, facts: facts)
            }
        }
        .recordsSnapshotFrame("library-sidebar")
        .modifier(LibrarySidebarSurface())
        .ignoresSafeArea(.keyboard)
    }

    /// Held tall, the menu's button: what the split view's sidebar toggle is
    /// on yours.
    private func menuButton(open: Bool) -> some View {
        Button {
            navigation.setVisibility(open ? .detailOnly : .all, in: layout)
        } label: {
            Label(open ? .libraryPanelHide : .libraryPanelShow, glyph: .panelLeft22, bold: legibility == .bold)
        }
        .accessibilityAddTraits(open ? .isSelected : [])
    }

    private func closeMenu() {
        navigation.setVisibility(.detailOnly, in: layout)
    }
}
