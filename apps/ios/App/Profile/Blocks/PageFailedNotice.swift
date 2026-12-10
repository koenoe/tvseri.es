import SwiftUI

/// Under a list whose next page failed (History's Load older, a member's
/// Circle's Load more): the web's `PaginationNotice` words, "Couldn’t load
/// more." with Try again, in the one failed card, said aloud as it appears
/// (the web's status region, WCAG 4.1.3). The rows above stay.
struct PageFailedNotice: View {
    let retry: () async -> Void

    var body: some View {
        RetryLine(message: Self.message, detail: nil, retry: retry)
            .recordsSnapshotFrame("page-failed")
            .onAppear {
                AccessibilityNotification.Announcement(String(localized: Self.message)).post()
            }
    }

    static let message: LocalizedStringResource = "Couldn’t load more."
}
