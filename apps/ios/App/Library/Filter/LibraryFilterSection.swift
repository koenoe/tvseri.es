import SwiftUI

/// A titled group of choices in the Filter sheet ("Status", "Sort").
struct LibraryFilterSection<Rows: View>: View {
    let title: String
    @ViewBuilder let rows: Rows

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(title)
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .padding(.horizontal, Spacing.s12)
                .accessibilityAddTraits(.isHeader)
            VStack(alignment: .leading, spacing: Spacing.s4) {
                rows
            }
        }
    }
}
