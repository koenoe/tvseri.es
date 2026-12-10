import Core
import SwiftUI
import Testing
@testable import tvseries

/// The Library tab's place: select, push, Back and folding between the
/// closed page with its slide-in menu and the open-wide menu beside it.
@MainActor
struct LibraryNavigationTests {
    /// Held tall, Calendar's month name slides its grid over the page, even
    /// after "Library" put the menu in the sidebar (10 Dec: it did nothing).
    @Test func heldTallCalendarsMonthNameSlidesTheGridOverThePage() {
        let navigation = LibraryNavigation(selection: .calendar)
        navigation.adopt(.slideOver)
        navigation.showMenu()
        #expect(!navigation.sidebarShowsPanel(in: .slideOver))

        LibraryCalendarPage.showGridPanel(in: navigation)

        #expect(navigation.isMenuOverPage)
        #expect(navigation.sidebarShowsPanel(in: .slideOver))
        #expect(navigation.shown == .calendar)
    }

    @Test func openWideShowsOverviewUntilTheViewerPicks() {
        let navigation = LibraryNavigation()
        #expect(navigation.selection == nil)
        #expect(navigation.shown == .overview)
        // Closed too: Overview is the first page (no root list).
        #expect(!navigation.isClosedMenuOpen)
    }

    @Test func selectingARowShowsItsPage() {
        let navigation = LibraryNavigation()
        navigation.select(.watchlist)
        #expect(navigation.selection == .watchlist)
        #expect(navigation.shown == .watchlist)
    }

    /// Home's sync note: History from its one source (the web's
    /// `?from=bbc-sync`), or all of it; asked again, it asks again.
    @Test func historyFromASourceShowsHistoryAndAsksForThatSource() {
        let navigation = LibraryNavigation(selection: .watchlist)
        navigation.showHistory(from: .bbcSync)
        let first = navigation.historyRequest
        #expect(navigation.shown == .history)
        #expect(first?.source == .bbcSync)

        navigation.showHistory(from: .bbcSync)
        #expect(navigation.historyRequest != first)
        navigation.showHistory(from: nil)
        #expect(navigation.historyRequest?.source == nil)
    }

    /// Closed, the Library button slides the menu over the page; a row
    /// shows its page and puts the menu away. Only closed it opens.
    @Test func closedTheMenuSlidesOverThePageAndAPickPutsItAway() {
        let navigation = LibraryNavigation()
        navigation.setClosedMenu(true)
        #expect(!navigation.isClosedMenuOpen)
        navigation.adopt(.collapsed)
        navigation.setClosedMenu(true)
        #expect(navigation.isClosedMenuOpen)
        navigation.select(.finished)
        #expect(!navigation.isClosedMenuOpen)
        #expect(navigation.shown == .finished)
        navigation.setClosedMenu(true)
        navigation.adopt(.sideBySide)
        #expect(!navigation.isClosedMenuOpen)
        #expect(navigation.visibility(in: .sideBySide) == .all)
    }

    @Test func foldingKeepsTheSelectionAndThePushedRoutes() {
        let navigation = LibraryNavigation()
        navigation.select(.favourites)
        navigation.push(SeriesRoute(id: 95396, source: "library"))
        // Folding swaps the split view's form; the model above it is untouched.
        #expect(navigation.selection == .favourites)
        #expect(navigation.path.count == 1)
    }

    @Test func anotherRowStartsItsPageWithNothingPushed() {
        let navigation = LibraryNavigation()
        navigation.select(.watching)
        navigation.push(SeriesRoute(id: 1, source: "library"))
        navigation.select(.stopped)
        #expect(navigation.path.isEmpty)
        #expect(navigation.shown == .stopped)
    }

    /// A member's Library opens over yours (from Circle) with a place of
    /// its own: moving about in theirs never touches yours, and Back leaves
    /// you where you were.
    @Test func aMembersLibraryNeverTouchesYourPlace() throws {
        let yours = LibraryNavigation(selection: .circle)
        yours.adopt(.sideBySide)
        let members = MemberLibraries()
        members.open("mara")
        let theirs = try #require(members.entries.last).navigation
        #expect(theirs !== yours)

        theirs.adopt(.sideBySide)
        theirs.select(.history)
        theirs.togglePanel()
        theirs.push(SeriesRoute(id: 1, source: "library"))
        #expect(yours.selection == .circle)
        #expect(yours.path.isEmpty)
        #expect(yours.visibility(in: .sideBySide) == .all)

        members.close()
        #expect(members.isEmpty)
        #expect(yours.selection == .circle)
    }

    /// Each member opens on top and Back returns to the one before, at the
    /// page they were on; the one on top opened again stays one.
    @Test func membersStackAndBackFindsTheOneBefore() throws {
        let members = MemberLibraries()
        members.open("mara")
        members.open("Mara")
        #expect(members.entries.count == 1)
        let mara = try #require(members.entries.last)
        mara.navigation.select(.circle)
        members.open("nina")
        #expect(members.entries.map(\.username) == ["mara", "nina"])
        members.close()
        #expect(members.entries.last?.id == mara.id)
        #expect(members.entries.last?.navigation.selection == .circle)
        members.closeAll()
        #expect(members.isEmpty)
    }

    @Test func popToRootClearsThePushesAndClosedReturnsToOverview() {
        let wide = LibraryNavigation(selection: .calendar)
        wide.push(SeriesRoute(id: 1, source: "library"))
        wide.popToRoot()
        #expect(wide.path.isEmpty)
        #expect(wide.selection == .calendar)

        let closed = LibraryNavigation(selection: .calendar)
        closed.adopt(.collapsed)
        closed.setClosedMenu(true)
        closed.push(SeriesRoute(id: 1, source: "library"))
        closed.popToRoot()
        #expect(closed.path.isEmpty)
        #expect(closed.shown == .overview)
        #expect(!closed.isClosedMenuOpen)
    }

    @Test func heldTallStartsOnThePageWithTheMenuPutAway() {
        let navigation = LibraryNavigation()
        navigation.adopt(.slideOver)
        #expect(navigation.columnVisibility == .detailOnly)
        #expect(!navigation.isMenuOverPage)
        #expect(navigation.shown == .overview)
    }

    /// The split view reads the pose its body measured, before `adopt`
    /// runs: held tall its first frame already has the menu put away.
    @Test func theFirstFrameFollowsTheMeasuredPoseBeforeAdopting() {
        let navigation = LibraryNavigation()
        #expect(navigation.visibility(in: .slideOver) == .detailOnly)
        #expect(navigation.visibility(in: .sideBySide) == .all)
        #expect(navigation.visibility(in: .collapsed) == .all)
    }

    /// Open wide and closed the visibility is fixed: the split view's own
    /// writes there (a collapse, a size-class change settling) change
    /// nothing, and carry nothing into held tall.
    @Test func openWideAndClosedTheSplitViewsWritesChangeNothing() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.setVisibility(.detailOnly, in: .sideBySide)
        #expect(navigation.columnVisibility == .all)
        navigation.adopt(.collapsed)
        navigation.setVisibility(.automatic, in: .collapsed)
        navigation.setVisibility(.all, in: .collapsed)
        #expect(navigation.columnVisibility == .all)
        navigation.adopt(.slideOver)
        #expect(navigation.columnVisibility == .detailOnly)
        // Held tall, the style's own default is the page, never the menu.
        navigation.setVisibility(.automatic, in: .slideOver)
        #expect(!navigation.isMenuOverPage)
        navigation.setVisibility(.doubleColumn, in: .slideOver)
        #expect(navigation.isMenuOverPage)
        navigation.setVisibility(.automatic, in: .slideOver)
        #expect(!navigation.isMenuOverPage)
    }

    /// The viewer opens the menu as the page appears: the pose adopted
    /// again (the same pose) keeps it open; a turn puts it away.
    @Test func openingTheMenuStraightAfterAppearingKeepsItOpen() {
        let navigation = LibraryNavigation()
        navigation.adopt(.slideOver)
        navigation.setVisibility(.all, in: .slideOver)
        navigation.adopt(.slideOver)
        #expect(navigation.isMenuOverPage)
        #expect(navigation.visibility(in: .slideOver) == .all)
        navigation.adopt(.sideBySide)
        navigation.adopt(.slideOver)
        #expect(!navigation.isMenuOverPage)
    }

    @Test func heldTallTheToggleSlidesTheMenuOverAndAChoiceClosesIt() {
        let navigation = LibraryNavigation()
        navigation.adopt(.slideOver)
        // The system's sidebar toggle writes the visibility.
        navigation.columnVisibility = .all
        #expect(navigation.isMenuOverPage)
        navigation.select(.history)
        #expect(navigation.columnVisibility == .detailOnly)
        #expect(!navigation.isMenuOverPage)
        #expect(navigation.shown == .history)
    }

    @Test func openWideTheMenuStaysBesideThePage() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.select(.watchlist)
        #expect(navigation.columnVisibility == .all)
        #expect(!navigation.isMenuOverPage)
    }

    @Test func foldingAndUnfoldingKeepTheSelection() {
        let navigation = LibraryNavigation()
        navigation.adopt(.slideOver)
        navigation.select(.calendar)
        navigation.adopt(.collapsed)
        // Closed, the chosen page fills the screen.
        #expect(navigation.selection == .calendar)
        navigation.adopt(.sideBySide)
        #expect(navigation.shown == .calendar)
        #expect(navigation.columnVisibility == .all)
        navigation.adopt(.slideOver)
        #expect(navigation.shown == .calendar)
        #expect(navigation.columnVisibility == .detailOnly)
    }

    @Test func openWideAPageWithAPanelHoldsItInTheSidebar() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.select(.calendar)
        #expect(navigation.sidebarShowsPanel)
        navigation.showMenu()
        #expect(!navigation.sidebarShowsPanel)
        #expect(navigation.shown == .calendar)
        navigation.select(.history)
        #expect(navigation.sidebarShowsPanel)
        navigation.select(.watching)
        #expect(!navigation.sidebarShowsPanel)
        // Closed, the page keeps its own sliding panel.
        navigation.select(.calendar)
        navigation.adopt(.collapsed)
        #expect(!navigation.sidebarShowsPanel)
    }

    /// Your year's years live in its panel wherever there is a sidebar:
    /// beside the page open wide, sliding in held tall (owner, 10 Dec); after
    /// "Library" and closed, the page draws its pills.
    @Test func yourYearHoldsItsYearsInThePanelWhereverThereIsASidebar() {
        let navigation = LibraryNavigation(selection: .year)
        navigation.adopt(.sideBySide)
        #expect(navigation.sidebarShowsPanel)
        navigation.showMenu()
        #expect(!navigation.sidebarShowsPanel, "back at the menu the page draws its pills")
        let tall = LibraryNavigation(selection: .year)
        tall.adopt(.slideOver)
        #expect(tall.sidebarShowsPanel)
        tall.adopt(.collapsed)
        #expect(!tall.sidebarShowsPanel)
    }

    /// Held tall, the one leading button slides in the same panel the
    /// sidebar holds open wide; a pick in it slides it away (owner, 9 Dec).
    @Test func heldTallTheSlideOverHoldsThePanelAndAPickClosesIt() {
        let navigation = LibraryNavigation()
        navigation.adopt(.slideOver)
        navigation.select(.history)
        #expect(navigation.sidebarShowsPanel)
        navigation.columnVisibility = .all
        #expect(navigation.isMenuOverPage)
        navigation.panelPicked()
        #expect(navigation.columnVisibility == .detailOnly)
        #expect(navigation.shown == .history)
        // Open wide a pick leaves the panel beside the page.
        navigation.adopt(.sideBySide)
        navigation.panelPicked()
        #expect(navigation.columnVisibility == .all)
    }

    // MARK: Open wide, the panel put away (owner, 10 Dec)

    /// Open wide the Library's panel button puts the panel away for the
    /// page's full width, and brings it back.
    @Test func openWideThePanelButtonPutsThePanelAwayAndBack() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        #expect(navigation.columnVisibility == .all)
        navigation.togglePanel()
        #expect(navigation.columnVisibility == .detailOnly)
        #expect(navigation.visibility(in: .sideBySide) == .detailOnly)
        navigation.togglePanel()
        #expect(navigation.columnVisibility == .all)
    }

    /// The choice sticks: another page, a fold to closed or held tall and
    /// back open wide keep the panel away until the button brings it back.
    @Test func thePutAwayPanelSticksAcrossPagesAndFolds() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.togglePanel()
        navigation.select(.history)
        #expect(navigation.columnVisibility == .detailOnly)
        navigation.adopt(.collapsed)
        #expect(navigation.columnVisibility == .all)
        navigation.adopt(.slideOver)
        #expect(navigation.columnVisibility == .detailOnly)
        #expect(!navigation.isMenuOverPage)
        navigation.adopt(.sideBySide)
        #expect(navigation.columnVisibility == .detailOnly)
    }

    /// Only the button moves it: the split view's own writes open wide (a
    /// fold or a size-class change settling) still change nothing.
    @Test func openWideTheSplitViewsWritesNeverMoveThePanel() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.togglePanel()
        navigation.setVisibility(.all, in: .sideBySide)
        navigation.setVisibility(.automatic, in: .sideBySide)
        #expect(navigation.columnVisibility == .detailOnly)
        navigation.togglePanel()
        navigation.setVisibility(.detailOnly, in: .sideBySide)
        #expect(navigation.columnVisibility == .all)
    }

    /// With the panel away, a page with a panel (Calendar's month grid,
    /// History's months) draws its own, as closed; with it beside the page,
    /// the sidebar holds it.
    @Test func withThePanelAwayPagesDrawTheirOwnPanel() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.select(.calendar)
        #expect(navigation.sidebarShowsPanel(in: .sideBySide))
        navigation.togglePanel()
        #expect(!navigation.sidebarShowsPanel(in: .sideBySide))
        #expect(navigation.sidebarShowsPanel(in: .slideOver))
        #expect(!navigation.sidebarShowsPanel(in: .collapsed))
    }

    /// One rule for where a page's controls go: the page draws its own
    /// whenever the sidebar shows something else: the menu after "Library",
    /// or a series pushed over the page (the sidebar then holds the menu,
    /// not History's months beside a series).
    @Test func thePageHoldsItsControlsWheneverTheSidebarShowsSomethingElse() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.select(.history)
        navigation.showMenu()
        #expect(!navigation.sidebarShowsPanel)
        navigation.select(.history)
        #expect(navigation.sidebarShowsPanel)
        navigation.push(SeriesRoute(id: 1, source: "library"))
        #expect(!navigation.sidebarShowsPanel)
        navigation.path = NavigationPath()
        #expect(navigation.sidebarShowsPanel)
        navigation.adopt(.slideOver)
        navigation.push(SeriesRoute(id: 1, source: "library"))
        #expect(!navigation.sidebarShowsPanel)
    }
}
