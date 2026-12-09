import SwiftUI

/// A Library page's one Filter item (owner, 9 Dec): it opens the page's
/// Filter sheet (Find, the page's filters, Sort, Reset). Its icon is the
/// app's own glyph, the web's sort mark on the Library's control
/// (`SortMenu.tsx`), as no glyph in the set draws a funnel.
struct LibraryFilterButton: View {
    let action: () -> Void

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button(action: action) {
            Label("Filter", glyph: .sort16, bold: legibility == .bold)
        }
    }
}
