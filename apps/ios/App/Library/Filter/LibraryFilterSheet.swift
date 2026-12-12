import SwiftUI

/// The one Filter sheet every Library page opens from its toolbar (owner,
/// 9 Dec): Find on top, then the page's own sections (a shelf's Status and
/// Sort; History's Came from and Jump to). Reset is the bar's trailing item
/// (`LibraryFilterReset`). Held tall and open wide it's a sheet at medium and
/// large; closed, the presentation host draws the same body in its bottom
/// card (`asSheet` false), under the card's own title, Close and Reset.
struct LibraryFilterSheet<Sections: View>: View {
    /// The page's Find ("Find in <title>"): its field types straight into
    /// the page's query.
    struct Find {
        let title: String
        let query: Binding<String>
        var onSubmit: (String) -> Void = { _ in }
    }

    /// The sheet's name: Filter, or what its one section picks (Months).
    var title = "Filter"
    var find: Find?
    var asSheet = true
    var reset: LibraryFilterReset?
    let onClose: () -> Void
    @ViewBuilder let sections: Sections

    @FocusState private var findFocused: Bool

    var body: some View {
        if asSheet {
            NavigationStack {
                ScrollView {
                    content
                }
                .scrollIndicators(.hidden)
                .scrollDismissesKeyboard(.interactively)
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(title)
                .navigationBarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                    if let reset {
                        ToolbarItem(placement: .topBarTrailing) {
                            LibraryFilterResetButton(reset: reset)
                        }
                    }
                }
            }
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        } else {
            // The closed card gives a fixed height (medium, then full), so
            // the body scrolls in it as the sheet's does.
            ScrollView {
                content
                    .padding(.bottom, Spacing.s12)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .scrollDismissesKeyboard(.interactively)
        }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: Spacing.s20) {
            if let find {
                ProfileLibraryFindField(
                    title: find.title,
                    query: find.query,
                    findFocus: $findFocused,
                    onSubmitQuery: find.onSubmit
                )
                .padding(.horizontal, Spacing.s4)
            }

            sections
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
    }
}
