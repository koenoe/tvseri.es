import SwiftUI

/// A card's options between hairlines (the web's `OPTIONS_CLASS`): a
/// service's profile, How far back and Sync rows, Plex's Pause and Whose
/// plays count; 16 apart and 16 in from each hairline, the brand's while
/// live.
struct ConnectionOptionsBlock<Content: View>: View {
    let live: Bool
    let brand: Color
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, Spacing.s16)
        .overlay(alignment: .top) { hairline }
        .overlay(alignment: .bottom) { hairline }
    }

    private var hairline: some View {
        Rectangle()
            .fill(live ? brand.opacity(0.18) : .white.opacity(0.07))
            .frame(height: 1)
            .accessibilityHidden(true)
    }
}
