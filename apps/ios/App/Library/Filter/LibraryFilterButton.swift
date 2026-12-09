import SwiftUI

/// A Library page's one Filter item (owner, 9 Dec): it opens the page's
/// Filter sheet (Find, the page's filters, Sort, Reset). Its icon is the
/// set's own filter glyph (three lines, shortening, as the system's
/// `line.3.horizontal.decrease`), drawn as the set draws it, not the sort
/// mark, which reads as sort.
struct LibraryFilterButton: View {
    let action: () -> Void

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button(action: action) {
            Label("Filter", glyph: .filter22, bold: legibility == .bold)
        }
    }
}
