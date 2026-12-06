import SwiftUI

/// One meta fact: a small line symbol, 6 pt, then its words in `meta`
/// white/60 (TOKENS.md §6, Meta items). Facts sit 16 apart in a `FlowLayout`.
struct MetaItem: View {
    let text: String
    let symbol: String?
    var color: Color = .white.opacity(0.6)

    var body: some View {
        HStack(spacing: Spacing.s6) {
            if let symbol {
                Image(systemName: symbol)
                    .font(.system(size: 12, weight: .regular))
                    .accessibilityHidden(true)
            }
            Text(text)
                .kitFont(.meta)
                .lineLimit(1)
        }
        .foregroundStyle(color)
    }
}
