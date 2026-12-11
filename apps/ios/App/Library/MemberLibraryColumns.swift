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
    @Bindable var navigation: LibraryNavigation
    let session: ProfileSession
    let facts: LibraryMenuFacts
    let layout: LibraryNavigation.Layout
    let actions: LibraryProfileActions

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(AppModel.self) private var model

    /// Signed out a member's Library is their year alone, with no identity
    /// to show in the bar.
    private var signedIn: Bool { model.phase == .signedIn }

    var body: some View {
        content
            .tabToolbar {
                LibraryPanelButton.item()
                LibraryIdentityPill.item(
                    session: session,
                    isHidden: !signedIn || navigation.pillItemHidden(in: layout),
                    shown: navigation.pillShown(in: layout)
                )
                actions
            }
            // The menu button holds the page's horizontal bar, as on yours.
            // Pushed, that bar minimized on scroll and stayed away after the
            // page changed, taking the button with it.
            .toolbarMinimizationBehavior(.never, for: .navigationBar)
    }

    @ViewBuilder
    private var content: some View {
        switch layout {
        case .collapsed:
            page()
                .environment(\.horizontalSizeClass, .compact)
                .librarySidePanel(
                    isOpen: $navigation.isClosedMenuOpen,
                    width: LibrarySidebarSurface.systemSidebarWidth
                ) {
                    LibraryMenu(session: session, facts: facts)
                }
        case .slideOver:
            slideOver
        case .sideBySide:
            beside
        }
    }

    private func page(sidebarBeside: Bool = false) -> some View {
        LibraryShownPage(destination: navigation.shown, session: session, sidebarBeside: sidebarBeside)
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
            // Their bar always holds the menu button, so it never collapses
            // as their sidebar comes and goes: no hold needed, as yours has.
            page(sidebarBeside: shown)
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
        page()
            .environment(\.horizontalSizeClass, .regular)
            .accessibilityHidden(navigation.isMenuOverPage)
            .librarySidePanel(
                isOpen: $navigation.isMenuOverPage,
                width: LibrarySidebarSurface.slideOverColumn
            ) {
                LibraryMenu(session: session, facts: facts)
            }
    }

    /// Their menu on the sidebar's surface, as yours held tall and open wide.
    private var menu: some View {
        LibraryMenu(session: session, facts: facts)
            .librarySidebar()
    }
}
