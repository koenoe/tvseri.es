import SwiftUI

/// The web's section header: the name in title2, then a 2 pt white/8 rule
/// running to the edge.
struct SectionHeader: View {
    let title: LocalizedStringResource

    var body: some View {
        HStack(spacing: Spacing.s16) {
            Text(title)
                .kitFont(.title2)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 2)
                .clipShape(.rect(cornerRadius: 2))
                .accessibilityHidden(true)
        }
        .frame(minHeight: 44)
    }
}
