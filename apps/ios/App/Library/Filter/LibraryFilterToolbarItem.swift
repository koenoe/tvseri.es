import SwiftUI

/// A Library page's one Filter item (owner, 9 Dec; shelves, History,
/// Calendar, Your year, Circle): it opens the page's Filter sheet, which
/// holds every choice about which slice the page shows. One slot, kind and
/// priority, so the pages can't drift apart. Its icon is the set's own filter
/// glyph (three lines, shortening, as the system's
/// `line.3.horizontal.decrease`), not the sort mark, which reads as sort.
/// Mounted from the first frame and switched with `.disabled` / `.hidden()`,
/// never created by an `if`, so the platform item keeps its identity.
struct LibraryFilterToolbarItem: ToolbarContent {
    var isEnabled = true
    var isHidden = false
    let action: () -> Void

    @Environment(\.legibilityWeight) private var legibility

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button(action: action) {
                Label("Filter", glyph: .filter22, bold: legibility == .bold)
            }
            .disabled(!isEnabled)
        }
        .visibilityPriority(.high)
        .tabHidden(isHidden)
    }
}
