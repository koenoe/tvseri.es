import Core
import SwiftUI

/// The person page's Filter (ACTION-AUDIT PE3, §0 trailing slot 2): which
/// of their series the list shows (All, Series, Guest roles, Behind the
/// camera), in the one Filter sheet every list filter opens. Held tall and
/// open wide a sheet; closed, the bottom card's body.
struct PersonSeriesFilterSheet: View {
    let filters: [PersonPage.Filter]
    @Binding var filter: PersonPage.Filter.ID
    var asSheet = true
    let onClose: () -> Void

    var body: some View {
        // A pick-one list: no Reset (All is its first row).
        LibraryFilterSheet(asSheet: asSheet, reset: nil, onClose: onClose) {
            LibraryFilterSection(title: "Show") {
                ForEach(filters) { choice in
                    LibraryFilterRow(title: choice.label, count: choice.count, selected: choice.id == filter) {
                        filter = choice.id
                    }
                }
            }
        }
    }
}
