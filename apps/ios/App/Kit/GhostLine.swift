import SwiftUI

/// A line of text still to come, in the text's own line box (the web's
/// `TextLine`, `ghosts.tsx`): a hidden space in the text's type token gives
/// the line its height, so the ghost follows the tokens, the pose's sizes and
/// Dynamic Type; a 12 pt bar (the web's `h-3`, r4) sits across it.
struct GhostLine: View {
    enum Width {
        /// A share of the line's column, for a line that fills it.
        case fraction(CGFloat)
        /// A typical text's width, for a line that sizes to its words.
        case points(CGFloat)
    }

    let token: KitFont
    var weight: Font.Weight? = nil
    var size: CGFloat? = nil
    var lineHeight: CGFloat? = nil
    var width: Width = .fraction(1)
    /// The bar's height (a big numeral's is taller).
    var bar: CGFloat = 12
    var look: GhostLook = .loading
    /// The fill on the white remote surface (`rkLine`) instead of white/5.
    var fill: Color? = nil

    init(
        _ token: KitFont,
        weight: Font.Weight? = nil,
        size: CGFloat? = nil,
        lineHeight: CGFloat? = nil,
        width: Width = .fraction(1),
        bar: CGFloat = 12,
        look: GhostLook = .loading,
        fill: Color? = nil
    ) {
        self.token = token
        self.weight = weight
        self.size = size
        self.lineHeight = lineHeight
        self.width = width
        self.bar = bar
        self.look = look
        self.fill = fill
    }

    var body: some View {
        Text(verbatim: " ")
            .kitFont(token, weight: weight, size: size, lineHeight: lineHeight)
            .hidden()
            // A typical text's width that gives way when the row is tight, as text truncates.
            .frame(minWidth: points == nil ? nil : 0, idealWidth: points, maxWidth: points, alignment: .leading)
            .frame(maxWidth: points == nil ? .infinity : nil, alignment: .leading)
            .overlay(alignment: .leading) {
                LeadingShare(share: share) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 4), look: look, fill: fill)
                        .frame(height: bar)
                }
            }
            .accessibilityHidden(true)
    }

    private var points: CGFloat? {
        if case let .points(value) = width { value } else { nil }
    }

    private var share: CGFloat {
        if case let .fraction(value) = width { value } else { 1 }
    }
}

/// Lines of a paragraph still to come, each in the text's line box, the last
/// one short as a paragraph's last line is (`lines` as the text's limit).
struct GhostText: View {
    let token: KitFont
    let lines: Int
    var weight: Font.Weight? = nil
    var last: CGFloat = 0.6
    var look: GhostLook = .loading

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(0..<lines, id: \.self) { index in
                let share = index == lines - 1 && lines > 1 ? last : 1
                GhostLine(token, weight: weight, width: .fraction(share), look: look)
            }
        }
    }
}

/// Lays its one view out at a share of the offered width, from the leading edge.
private struct LeadingShare: Layout {
    let share: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        proposal.replacingUnspecifiedDimensions(by: .zero)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let width = bounds.width * min(1, max(0, share))
        for subview in subviews {
            subview.place(
                at: CGPoint(x: bounds.minX, y: bounds.midY),
                anchor: .leading,
                proposal: ProposedViewSize(width: width, height: bounds.height)
            )
        }
    }
}
