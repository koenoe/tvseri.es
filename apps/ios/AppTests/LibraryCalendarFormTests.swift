import SwiftUI
import Testing
@testable import tvseries

/// The Calendar page's form follows the room it gets (owner, 10 Dec): the
/// whole month in the page in every pose, the web's desktop cells from its
/// `md` (768), the closed display's below.
struct LibraryCalendarFormTests {
    @Test func theWholeWindowOpenWideIsTheWebsDesktopMonth() {
        // 951 less the side bar: the sidebar put away.
        #expect(LibraryCalendarForm.form(width: 885) == .month)
        #expect(LibraryCalendarForm.form(width: 768) == .month)
    }

    @Test func belowTheWebsMdThePageHasTheCompactMonth() {
        // Beside the sidebar open wide, held tall, closed.
        for width: CGFloat in [454, 669, 466, 767] {
            #expect(LibraryCalendarForm.form(width: width) == .compact, "\(width)")
        }
    }
}
