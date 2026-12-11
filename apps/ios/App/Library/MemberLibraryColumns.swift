import Core
import SwiftUI

/// A member's Library as a page on the viewer's stack (`MemberLibraryScreen`),
/// laid out as yours by the same `LibraryNavigation` rules, since yours is a
/// split view and a split view can't be pushed: open wide their menu beside
/// the page until the menu button puts it away; held tall the menu slides
/// over the page as the split view's overlay does; closed it is yours
/// exactly, the page with the menu sliding in (`librarySidePanel`). The
/// menu button leads and the landing's Follow trails in every pose, so the
/// bar holds them in the same slots as yours.
struct MemberLibraryColumns: View {
    let navigation: LibraryNavigation
    let session: ProfileSession
    let facts: LibraryMenuFacts
    let layout: LibraryNavigation.Layout
    let actions: LibraryProfileActions

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        content
            .toolbar {
                LibraryPanelButton.item(underBack: true)
                actions
            }
    }

    @ViewBuilder
    private var content: some View {
        switch layout {
        case .collapsed:
            page
                .environment(\.horizontalSizeClass, .compact)
                .librarySidePanel(isOpen: closedMenu) {
                    LibraryMenu(session: session, facts: facts)
                }
        case .slideOver:
            slideOver
        case .sideBySide:
            beside
        }
    }

    private var page: some View {
        LibraryDestinationView(destination: navigation.shown, session: session)
            .id(navigation.shown)
            .ignoresSafeArea(.keyboard)
    }

    /// Open wide: their menu beside the page, until the menu button puts it
    /// away for the page's full width.
    private var beside: some View {
        let shown = !navigation.panelHiddenWide
        return HStack(spacing: 0) {
            if shown {
                menu
                    .frame(width: LibrarySidebarSurface.systemSidebarWidth)
                    .transition(reduceMotion ? .opacity : .move(edge: .leading))
            }
            page
                .environment(\.librarySidebarBeside, shown)
                .frame(maxWidth: .infinity)
        }
        .environment(\.horizontalSizeClass, .regular)
        .animation(reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28), value: shown)
    }

    /// Held tall: the page, their menu sliding over it from the menu button
    /// at the split view's overlay width; a pick or a tap outside puts it
    /// away. The menu over the page is the one thing in reach, as the split
    /// view's overlay: VoiceOver stays in it, and escape closes it.
    private var slideOver: some View {
        let over = navigation.isMenuOverPage
        return page
            .environment(\.horizontalSizeClass, .regular)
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
                    menu
                        .frame(width: LibrarySidebarSurface.slideOverColumn)
                        .frame(maxHeight: .infinity)
                        .shadow(color: .black.opacity(0.45), radius: 24, x: 8)
                        .transition(reduceMotion ? .opacity : .move(edge: .leading))
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { closeMenu() }
                }
            }
            .animation(reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28), value: over)
    }

    /// Their menu on the sidebar's surface, as yours held tall and open wide.
    private var menu: some View {
        LibraryMenu(session: session, facts: facts)
            .recordsSnapshotFrame("library-sidebar")
            .modifier(LibrarySidebarSurface())
            .ignoresSafeArea(.keyboard)
    }

    private var closedMenu: Binding<Bool> {
        Binding(
            get: { navigation.isClosedMenuOpen },
            set: { navigation.setClosedMenu($0) }
        )
    }

    private func closeMenu() {
        navigation.setVisibility(.detailOnly, in: layout)
    }
}
