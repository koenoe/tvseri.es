import Core
import SwiftUI

/// A bounded numbered list (the web's `RankedList` at phone width): five at
/// a time, each row its place, title, year and network, with "Show 6 to 10
/// of 50" until the last. Open wide two columns of five a page fill the
/// width, the next five folding in the same way.
struct LandingRankedList: View {
    let items: [Landing.RankedItem]
    let title: String
    let source: String

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = Self.step

    static let step = 5

    var body: some View {
        let visible = Array(items.prefix(shown))
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if pose == .wide {
                let half = (visible.count + 1) / 2
                HStack(alignment: .top, spacing: Spacing.s32) {
                    column(Array(visible.prefix(half)))
                    column(Array(visible.dropFirst(half)))
                }
            } else {
                column(visible)
            }
            if shown < items.count {
                Button {
                    withAnimation(reduceMotion ? nil : .snappy) { shown += Self.step }
                } label: {
                    Text(.landingShowMore(shown + 1, min(shown + Self.step, items.count), items.count))
                }
                .buttonStyle(.borderedCapsule(leadingIcon: false))
            }
        }
    }

    private func column(_ rows: [Landing.RankedItem]) -> some View {
        VStack(spacing: 0) {
            ForEach(rows) { item in
                RankedRow(item: item, source: source)
            }
        }
        .frame(maxWidth: .infinity, alignment: .top)
    }
}

private struct RankedRow: View {
    let item: Landing.RankedItem
    let source: String

    var body: some View {
        let route = SeriesRoute(id: item.id, source: source)
        NavigationLink(value: route) {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s16) {
                Text(item.rank.formatted())
                    .kitFont(.title3)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.4))
                    .frame(width: 32, alignment: .trailing)
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    Text(verbatim: item.title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    MetaRow(items: facts)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.vertical, Spacing.s12)
            .frame(minHeight: 64)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: "\(item.rank). \(item.title)"))
        .accessibilityValue(Text(verbatim: [item.year, item.network].filter { !$0.isEmpty }.joined(separator: ", ")))
    }

    private var facts: [MetaItem] {
        var items: [MetaItem] = []
        if !item.year.isEmpty { items.append(MetaItem(text: item.year, glyph: .calendar13)) }
        if !item.network.isEmpty { items.append(MetaItem(text: item.network, glyph: .variantTv13)) }
        return items
    }
}
