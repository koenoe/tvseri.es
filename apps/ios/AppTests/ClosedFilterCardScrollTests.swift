import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Closed, a Filter card gets a fixed height (medium, then full), so a
    /// body taller than that must scroll in it (owner, 11 Dec: History's
    /// Came from and Jump to ran off the card's foot and couldn't scroll).
    @MainActor
    struct ClosedFilterCardScrollTests {
        @Test func aTallClosedFilterBodyScrolls() async throws {
            let body = LibraryFilterSheet(asSheet: false, onClose: {}) {
                VStack(spacing: Spacing.s12) {
                    ForEach(0 ..< 40, id: \.self) { row in
                        Text(verbatim: "Row \(row)").frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    }
                }
            }
            .frame(height: 400)
            let window = try SnapshotWindow.show(body, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(10)

            let scroll = try #require(PageMotionProbe.largestScroll(in: window), "the closed body has no scroll view")
            #expect(scroll.contentSize.height > scroll.bounds.height + 100, "content \(scroll.contentSize.height) in \(scroll.bounds.height)")
            #expect(scroll.bounds.height <= 400.5, "the scroll view grew past its card: \(scroll.bounds.height)")
        }
    }
}
