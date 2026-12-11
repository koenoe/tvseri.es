import SwiftUI

/// A Library page's one Filter item (owner, 9 Dec): it opens the page's
/// Filter sheet, which holds every choice about which slice the page shows
/// (ACTION-AUDIT §0, 11 Dec). Its icon is the set's own filter glyph (three
/// lines, shortening, as the system's `line.3.horizontal.decrease`), not the
/// sort mark, which reads as sort.
struct LibraryFilterButton: View {
    let action: () -> Void

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button(action: action) {
            Label("Filter", glyph: .filter22, bold: legibility == .bold)
        }
    }
}

/// The Filter item every Library page mounts (shelves, History, Calendar,
/// Your year, Circle): one slot, kind and priority, so the pages can't drift
/// apart (audit LB42). Mounted from the first frame and switched with
/// `.disabled` / `.hidden()`, never created by an `if`, so the platform item
/// keeps its identity.
struct LibraryFilterToolbarItem: ToolbarContent {
    var isEnabled = true
    var isHidden = false
    let action: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            LibraryFilterButton(action: action)
                .disabled(!isEnabled)
        }
        .visibilityPriority(.high)
        .tabHidden(isHidden)
    }
}
