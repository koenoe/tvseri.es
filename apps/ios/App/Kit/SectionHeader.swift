import SwiftUI

/// The web's section header: the name in title2, then a 2 pt white/8 rule
/// running to the edge.
struct SectionHeader: View {
    private let title: Text

    init(title: LocalizedStringResource) {
        self.title = Text(title)
    }

    /// A name the server wrote ("Top Picks for November").
    init(verbatim title: String) {
        self.title = Text(verbatim: title)
    }

    var body: some View {
        HStack(spacing: Spacing.s16) {
            title
                .kitFont(.title2)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
                // The name takes the width it needs first; the rule gets the
                // rest, so it never makes the name wrap early.
                .layoutPriority(1)
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 2)
                .clipShape(.rect(cornerRadius: 2))
                .accessibilityHidden(true)
        }
        .frame(minHeight: 44)
    }
}
