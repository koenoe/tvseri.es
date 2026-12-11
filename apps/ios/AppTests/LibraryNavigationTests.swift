import Core
import SwiftUI
import Testing
@testable import tvseries

/// The Library tab's place: select, push, Back and folding between the
/// closed page with its slide-in menu and the open-wide menu beside it.
@MainActor
struct LibraryNavigationTests {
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

    /// Closed the menu lies over the whole stack: any push puts it away
    /// (one append, the navigator's, a link's or a member's Library's), so
    /// Back doesn't bring it back over the page. Open wide a push makes the
    /// sidebar give way, and Back brings it back.
    @Test func aPushPutsTheMenuAwayAndOpenWideTakesTheFullWidth() {
        let navigation = LibraryNavigation()
        navigation.adopt(.collapsed)
        navigation.setClosedMenu(true)
        navigation.path.append(SeriesRoute(id: 1))
        #expect(!navigation.isClosedMenuOverPage)
        navigation.path = NavigationPath()
        navigation.setClosedMenu(true)
        navigation.path.append(SeriesRoute(id: 2))
        navigation.path.removeLast()
        #expect(!navigation.isClosedMenuOpen)

        let wide = LibraryNavigation()
        wide.adopt(.sideBySide)
        #expect(wide[visibilityIn: .sideBySide, covered: false] == .all)
        #expect(wide[visibilityIn: .sideBySide, covered: true] == .detailOnly)
        #expect(wide[visibilityIn: .slideOver, covered: true] == .detailOnly)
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
        navigation.path.append(SeriesRoute(id: 95396, source: "library"))
        // Folding swaps the split view's form; the model above it is untouched.
        #expect(navigation.selection == .favourites)
        #expect(navigation.path.count == 1)
    }

    @Test func anotherRowStartsItsPageWithNothingPushed() {
        let navigation = LibraryNavigation()
        navigation.select(.watching)
        navigation.path.append(SeriesRoute(id: 1, source: "library"))
        navigation.select(.stopped)
        #expect(navigation.path.isEmpty)
        #expect(navigation.shown == .stopped)
    }

    /// A member's Library is pushed on your Library's page column (from
    /// Circle) with a place of its own: moving about in theirs never
    /// touches yours, and Back leaves you where you were.
    @Test func aMembersLibraryNeverTouchesYourPlace() throws {
        let yours = LibraryNavigation(selection: .circle)
        yours.adopt(.sideBySide)
        let members = MemberLibraries()
        let path = Binding { yours.path } set: { yours.path = $0 }
        members.open("mara", signedIn: true, on: path)
        let theirs = try #require(members.entries.last).navigation
        #expect(theirs !== yours)
        #expect(yours.path.count == 1)

        theirs.adopt(.sideBySide)
        theirs.select(.history)
        theirs.path.append(SeriesRoute(id: 1, source: "library"))
        #expect(yours.selection == .circle)
        #expect(yours.visibility(in: .sideBySide) == .all)

        yours.path.removeLast()
        members.pathChanged(count: yours.path.count)
        #expect(members.isEmpty)
        #expect(yours.selection == .circle)
        #expect(yours.path.isEmpty)
    }

    /// Each member is pushed on top and Back returns to the one before, at
    /// the page they were on; the one on top opened again stays one.
    @Test func membersStackAndBackFindsTheOneBefore() throws {
        var stack = NavigationPath()
        let path = Binding { stack } set: { stack = $0 }
        let members = MemberLibraries()
        members.open("mara", signedIn: true, on: path)
        members.open("Mara", signedIn: true, on: path)
        #expect(members.entries.count == 1)
        #expect(stack.count == 1)
        let mara = try #require(members.entries.last)
        mara.navigation.select(.circle)
        members.open("nina", signedIn: true, on: path)
        #expect(members.entries.map(\.username) == ["mara", "nina"])
        stack.removeLast()
        members.pathChanged(count: stack.count)
        #expect(members.entries.last?.id == mara.id)
        #expect(members.entries.last?.navigation.selection == .circle)
        stack = NavigationPath()
        members.pathChanged(count: 0)
        #expect(members.isEmpty)
    }

    @Test func popToRootClearsThePushesAndClosedReturnsToOverview() {
        let wide = LibraryNavigation(selection: .calendar)
        wide.path.append(SeriesRoute(id: 1, source: "library"))
        wide.popToRoot()
        #expect(wide.path.isEmpty)
        #expect(wide.selection == .calendar)

        let closed = LibraryNavigation(selection: .calendar)
        closed.adopt(.collapsed)
        closed.setClosedMenu(true)
        closed.path.append(SeriesRoute(id: 1, source: "library"))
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
        // Closed the split view shows the page alone: the menu is the
        // shell's card over it, never the column.
        #expect(navigation.visibility(in: .collapsed) == .detailOnly)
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
        #expect(navigation.columnVisibility == .detailOnly)
        #expect(!navigation.isClosedMenuOpen)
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

    /// Each pose's default (owner, 10 Dec): open wide the sidebar beside
    /// the page, held tall and closed the menu hidden; the one menu button
    /// toggles it in each.
    @Test func theMenuButtonTogglesEachPosesDefault() {
        for layout in [LibraryNavigation.Layout.collapsed, .slideOver, .sideBySide] {
            let navigation = LibraryNavigation(selection: .history)
            navigation.adopt(layout)
            #expect(navigation.menuShown == (layout == .sideBySide), "\(layout) default")
            navigation.toggleMenu()
            #expect(navigation.menuShown != (layout == .sideBySide), "\(layout) toggled")
            navigation.toggleMenu()
            #expect(navigation.menuShown == (layout == .sideBySide), "\(layout) back")
        }
        let wide = LibraryNavigation()
        wide.adopt(.sideBySide)
        #expect(wide.columnVisibility == .all)
        wide.toggleMenu()
        #expect(wide.columnVisibility == .detailOnly)
        let tall = LibraryNavigation()
        tall.adopt(.slideOver)
        #expect(tall.columnVisibility == .detailOnly)
        tall.toggleMenu()
        #expect(tall.columnVisibility == .all)
    }

    /// A menu choice puts the slid-over menu away, held tall and closed.
    @Test func aChoiceInTheSlidOverMenuPutsItAway() {
        for layout in [LibraryNavigation.Layout.collapsed, .slideOver] {
            let navigation = LibraryNavigation()
            navigation.adopt(layout)
            navigation.toggleMenu()
            #expect(navigation.menuShown)
            navigation.select(.calendar)
            #expect(!navigation.menuShown)
            #expect(navigation.shown == .calendar)
        }
    }

    // MARK: The remembered choice (owner, 10 Dec)

    /// Closing the sidebar open wide sticks across pages and folds for the
    /// session until the button reopens it; held tall and closed the menu
    /// starts hidden after every pose change.
    @Test func openWidesChoiceSticksAndTheOverlayStartsHidden() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.toggleMenu()
        navigation.select(.history)
        #expect(navigation.columnVisibility == .detailOnly)
        navigation.adopt(.slideOver)
        #expect(!navigation.menuShown, "held tall starts hidden")
        navigation.toggleMenu()
        #expect(navigation.menuShown)
        navigation.adopt(.collapsed)
        #expect(!navigation.menuShown, "a fold puts the overlay away")
        navigation.adopt(.sideBySide)
        #expect(navigation.columnVisibility == .detailOnly, "open wide keeps the viewer's choice")
        #expect(navigation.identityInBar(in: .sideBySide))
        navigation.toggleMenu()
        #expect(navigation.columnVisibility == .all)
        #expect(!navigation.identityInBar(in: .sideBySide))
    }

    /// Only the button moves it open wide: the split view's own writes (a
    /// fold or a size-class change settling) change nothing.
    @Test func openWideTheSplitViewsWritesNeverMoveTheSidebar() {
        let navigation = LibraryNavigation()
        navigation.adopt(.sideBySide)
        navigation.toggleMenu()
        navigation.setVisibility(.all, in: .sideBySide)
        navigation.setVisibility(.automatic, in: .sideBySide)
        #expect(navigation.columnVisibility == .detailOnly)
    }
}
