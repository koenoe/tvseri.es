import SwiftUI
import Testing
@testable import tvseries

/// The Calendar page's form follows the room it gets (owner and the panel
/// audit, 10 Dec): the month grid is on screen once, in the page wherever
/// it has room (held tall and open wide), otherwise in the slide-in panel.
struct LibraryCalendarFormTests {
    @Test func theWholeWindowOpenWideIsTheWebsDesktopMonth() {
        // 951 less the side bar: the sidebar put away.
        #expect(LibraryCalendarForm.form(width: 885, pose: .wide) == .month)
        #expect(LibraryCalendarForm.form(width: 768, pose: .wide) == .month)
    }

    @Test func besideTheSidebarThePageKeepsACompactMonth() {
        // The split view's detail beside the 431 pt sidebar, whatever it holds.
        #expect(LibraryCalendarForm.form(width: 454, pose: .wide) == .compact)
        #expect(LibraryCalendarForm.pageHasGrid(.wide))
    }

    @Test func heldTallThePageHasTheWholeMonth() {
        #expect(LibraryCalendarForm.form(width: 669, pose: .tall) == .compact)
        #expect(LibraryCalendarForm.pageHasGrid(.tall))
    }

    @Test func closedThePageHasTheStripAndThePanelTheGrid() {
        #expect(LibraryCalendarForm.form(width: 466, pose: .closed) == .strip)
        #expect(!LibraryCalendarForm.pageHasGrid(.closed))
    }
}
