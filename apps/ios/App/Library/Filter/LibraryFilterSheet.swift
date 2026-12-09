import SwiftUI

/// The one Filter sheet every Library page opens from its toolbar (owner,
/// 9 Dec): Find on top, then the page's own sections (a shelf's Status and
/// Sort; History's Came from and Jump to), and Reset once anything is set.
/// Held tall and open wide it's a sheet at medium and large; closed, the
/// presentation host draws the same body in its bottom card (`asSheet`
/// false), under the card's own title and Close.
struct LibraryFilterSheet<Sections: View>: View {
    /// The page's Find ("Find in <title>"): its field types straight into
    /// the page's query.
    struct Find {
        let title: String
        let query: Binding<String>
        var onSubmit: (String) -> Void = { _ in }
    }

    var find: Find?
    var asSheet = true
    let canReset: Bool
    let onReset: () -> Void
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
                .navigationTitle("Filter")
                .navigationBarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                }
            }
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        } else {
            content
                .padding(.bottom, Spacing.s12)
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

            if canReset {
                Button("Reset", action: onReset)
                    .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                    .padding(.horizontal, Spacing.s4)
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
    }
}
