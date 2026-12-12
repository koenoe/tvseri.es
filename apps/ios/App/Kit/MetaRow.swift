import SwiftUI

/// One line of facts that never cuts a value: when they don't all fit, whole
/// facts drop from the end (what, then when, then how much), and a first fact
/// wider than the line ends in an ellipsis. The web's `MetaRow fit="drop"`.
/// Items sit `Spacing.metaGap` apart; pass `MetaItem`s, in order.
struct MetaRow: View {
    let items: [MetaItem]
    /// 16 between items; the web's phone Spotlight sets 12 (`gap-3`).
    var spacing: CGFloat = Spacing.metaGap
    /// Alignment for the single-item truncation fallback (`.center` for centred Spotlight/PickResult).
    var alignment: Alignment = .leading

    var body: some View {
        ViewThatFits(in: .horizontal) {
            ForEach(Array(stride(from: items.count, to: 0, by: -1)), id: \.self) { count in
                line(Array(items.prefix(count)))
            }
            // Only the first fact, truncated to the line.
            if let first = items.first {
                first.frame(maxWidth: .infinity, alignment: alignment)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private func line(_ facts: [MetaItem]) -> some View {
        HStack(spacing: spacing) {
            ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                fact.fixedSize()
            }
        }
    }
}
