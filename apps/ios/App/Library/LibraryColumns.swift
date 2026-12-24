import Core
import SwiftUI

/// A Library's two columns as one page, yours (the root of the Library tab's
/// stack, `OwnerLibrary`) and a member's (pushed on the viewer's stack,
/// `MemberLibraryScreen`), laid out by the same `LibraryNavigation` rules:
/// open wide the menu beside the page until the menu button puts it away;
/// held tall the menu slides over the page; closed the page with the menu
/// sliding in. Pushes go over the whole page, so Back reveals both columns
/// as they were, with nothing to hide or show (owner, 11 Dec). The menu
/// button leads and the landing's Follow trails in every pose.
///
/// The page is one view in every pose: only the menu's presentation around
/// it changes, so a fold keeps the page and its scroll.
struct LibraryColumns: View {
    @Bindable var navigation: LibraryNavigation
    let session: ProfileSession
    let layout: LibraryNavigation.Layout
    /// Your Library's tab: closed its menu is the shell's card over the tab
    /// view (`LibraryClosedMenu`), not a panel of the page's own.
    var inTab = false

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.tabOnShow) private var tabOnShow
    @Environment(\.libraryIsOwner) private var isOwner

    /// Signed out a member's Library is their year alone, with no identity
    /// to show in the bar.
    private var signedIn: Bool { model.phase == .signedIn }

    /// The columns' own width, as laid out, and whether they're on screen.
    /// Covered (a push over them, another tab) they keep their old size
    /// until they show again: a fold to open wide there would put the
    /// sidebar beside a page squeezed into the tall width, and History's
    /// lazy rows, measured at that width, came back with Back at a wrong
    /// height and lost the page's scroll. On screen the pose decides alone.
    @State private var width: CGFloat?
    @State private var onScreen = true

    /// Room for the sidebar beside a page at least as wide as the menu
    /// held tall: open wide's window has it, a held-tall size doesn't.
    private static let besideMinimum = LibrarySidebarSurface.systemSidebarWidth + LibrarySidebarSurface.slideOverColumn

    var body: some View {
        let roomy = onScreen || width.map { $0 >= Self.besideMinimum } ?? true
        let present = layout == .sideBySide && roomy
        let beside = present && !navigation.panelHiddenWide
        let closedPanel = inTab ? .constant(false) : $navigation.isClosedMenuOpen
        // Only the menu button's toggle slides the column; a fold swaps
        // the form at once.
        SidebarColumns(present: present, hidden: navigation.panelHiddenWide) {
            menuWithSettings
                .librarySidebar()
        } page: {
            LibraryShownPage(destination: navigation.shown, session: session, sidebarBeside: beside)
                .environment(\.horizontalSizeClass, layout == .collapsed ? .compact : .regular)
                // The menu over the page is the one thing in reach.
                .accessibilityHidden(navigation.isMenuOverPage)
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .onAppear { onScreen = true }
        .onDisappear { onScreen = false }
        // Held tall: the menu over the page at about 60% of it, as Mail's.
        .librarySidePanel(isOpen: $navigation.isMenuOverPage, width: LibrarySidebarSurface.slideOverColumn) {
            menuWithSettings
        }
        // Closed, a member's: their menu sliding in over the page.
        .librarySidePanel(isOpen: closedPanel, width: LibrarySidebarSurface.systemSidebarWidth) {
            LibraryMenu(session: session)
        }
        .tabToolbar {
            LibraryFollowItem(
                session: session,
                toast: presenter.toast,
                isShown: !isOwner && signedIn && !session.isUnnamed && navigation.shown == .overview
            )
        }
        // A menu over the page is modal (owner, 11 Dec): the page's actions
        // leave the bar while it shows, as on a tab not on show, so the
        // Duo's vertical bar offers nothing under it.
        .environment(\.tabOnShow, tabOnShow && !navigation.menuCoversPage)
        // Outside that switch: the menu button alone holds the bar's height,
        // so the bar never collapses as the menu comes and goes.
        .tabToolbar {
            LibraryPanelButton.item()
            // Before the pill: its item stays a moment after the sidebar
            // comes (`LibraryPillStep`), and after it Settings would start
            // mid-bar.
            LibrarySettingsCorner.item(
                column: beside ? LibrarySidebarSurface.systemSidebarWidth : LibrarySidebarSurface.slideOverColumn,
                isHidden: !(hasSettings && (beside || navigation.isMenuOverPage))
            )
            LibraryIdentityPill.item(
                session: session,
                isHidden: !signedIn || navigation.pillItemHidden(in: layout),
                shown: navigation.pillShown(in: layout)
            )
        }
    }

    private var hasSettings: Bool { isOwner && signedIn }

    /// The menu under the page's bar, Settings' circle on its card.
    private var menuWithSettings: some View {
        LibraryMenu(session: session)
            .overlay(alignment: .topTrailing) {
                if hasSettings { LibrarySettingsGear() }
            }
    }
}
