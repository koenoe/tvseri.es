import SwiftUI

/// Reserve the longest season once. A longer grid scrolls in that room,
/// with a glimpse of the next row. Measure a chip at the actual column width.
struct ChipGrid<Chip: View, Content: View>: View {
    let count: Int?
    var columns: Int?
    var visibleRows = 4
    var rowSpacing = Spacing.s8
    /// The target's ring is drawn outside its chip.
    var inset: CGFloat = 0
    var initialEpisode: Int?
    @ViewBuilder let chip: Chip
    @ViewBuilder let content: Content

    var body: some View {
        let layout = GridRoom(count: count, columns: columns, visibleRows: visibleRows, rowSpacing: rowSpacing)
        layout {
            LazyVGrid(columns: layout.items, spacing: rowSpacing) { chip }
                .hidden()
                .accessibilityHidden(true)
        }
        .padding(.vertical, inset)
        .overlay {
            ScrollViewReader { scroll in
                ScrollView {
                    LazyVGrid(columns: layout.items, spacing: rowSpacing) { content }
                        .padding(inset)
                }
                .padding(.horizontal, -inset)
                .scrollBounceBehavior(.basedOnSize)
                .scrollIndicators(.hidden)
                .onChange(of: initialEpisode, initial: true) { _, episode in
                    if let episode { scroll.scrollTo(episode, anchor: .center) }
                }
            }
        }
    }
}

private struct GridRoom: Layout {
    let count: Int?
    let columns: Int?
    let visibleRows: Int
    let rowSpacing: CGFloat

    private let minimum: CGFloat = 60
    private let spacing = Spacing.s8

    var items: [GridItem] {
        if let columns {
            return Array(repeating: GridItem(.flexible(), spacing: spacing), count: columns)
        }
        return [GridItem(.adaptive(minimum: minimum), spacing: spacing)]
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let row = subviews.first else { return .zero }
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? minimum
        let across = columns.map { CGFloat($0) } ?? max(1, ((width + spacing) / (minimum + spacing)).rounded(.down))
        let height = row.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
        let rows = count.map { max(1, (CGFloat($0) / across).rounded(.up)) } ?? CGFloat(visibleRows + 1)
        let shown = min(rows, CGFloat(visibleRows))
        let hint = rows > shown ? rowSpacing + Spacing.s4 : 0
        return CGSize(width: width, height: shown * height + (shown - 1) * rowSpacing + hint)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(width: bounds.width, height: nil))
    }
}
