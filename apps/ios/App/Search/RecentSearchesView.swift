import SwiftUI

/// "RECENT": the last series opened from search as chips (48 tall, r12,
/// ink 5%, a 24 × 36 poster and the title), each pushing its series again.
struct RecentSearchesView: View {
    @Environment(RecentSearches.self) private var recents

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchRecent)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                ForEach(recents.items) { item in
                    NavigationLink(value: SeriesRoute(id: item.id, source: "recent")) {
                        HStack(spacing: Spacing.s12) {
                            Picture(item.poster, .backdrop)
                                .frame(width: 24, height: 36)
                                .clipShape(.rect(cornerRadius: 4))
                                .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(.black.opacity(0.1), lineWidth: 1))
                            Text(item.title)
                                .kitFont(.bodySm, weight: .medium)
                                .foregroundStyle(Color.rkW80)
                                .lineLimit(1)
                        }
                        .padding(.leading, Spacing.s8)
                        .padding(.trailing, Spacing.s16)
                        .frame(height: 48)
                        .background(.black.opacity(0.05), in: .rect(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}
