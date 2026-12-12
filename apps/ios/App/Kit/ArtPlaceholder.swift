import SwiftUI

/// A series or episode without art, as the web's `ArtPlaceholder`
/// (`components/ui/tile/PosterArt.tsx`): a dark 165° gradient, a dashed
/// white/14 outline inset from the edge, and the title bottom-left in up to
/// three lines. Fills its frame; the caller clips it.
struct ArtPlaceholder: View {
    let title: String
    /// The frame's corner radius; the outline's follows it, inset.
    let radius: CGFloat

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            // CSS 165deg: towards the bottom, a little to the right.
            LinearGradient(
                stops: [
                    .init(color: Self.top, location: 0),
                    .init(color: Self.foot, location: 0.7),
                ],
                startPoint: UnitPoint(x: 0.37, y: 0.02),
                endPoint: UnitPoint(x: 0.63, y: 0.98)
            )
            RoundedRectangle(cornerRadius: max(2, radius - Spacing.s8))
                .strokeBorder(.white.opacity(0.14), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                .padding(Spacing.s8)
            if !title.isEmpty {
                // A word wider than the column runs on whole and is clipped,
                // as the web's (no break-words), never broken mid-word.
                WholeWords {
                    Text(title)
                        .lineLimit(3)
                        .multilineTextAlignment(.leading)
                    ForEach(Array(title.split(whereSeparator: \.isWhitespace).enumerated()), id: \.offset) { _, word in
                        Text(word).lineLimit(1).fixedSize().hidden()
                    }
                }
                .kitFont(.body, weight: .semibold)
                .foregroundStyle(.white)
                .padding(Spacing.s20)
            }
        }
        .accessibilityHidden(true)
    }

    /// Lays the text (first subview) out at least as wide as its widest
    /// word (the hidden rest), at the column's width otherwise; reports the
    /// column's width, so the overflow is the caller's to clip.
    private struct WholeWords: Layout {
        func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
            guard let text = subviews.first else { return .zero }
            let width = textWidth(proposal, subviews)
            let size = text.sizeThatFits(ProposedViewSize(width: width, height: proposal.height))
            return CGSize(width: proposal.width.map { min($0, size.width) } ?? size.width, height: size.height)
        }

        func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
            guard let text = subviews.first else { return }
            let width = textWidth(ProposedViewSize(width: bounds.width, height: bounds.height), subviews)
            text.place(at: bounds.origin, proposal: ProposedViewSize(width: width, height: bounds.height))
            for word in subviews.dropFirst() {
                word.place(at: bounds.origin, proposal: .unspecified)
            }
        }

        private func textWidth(_ proposal: ProposedViewSize, _ subviews: Subviews) -> CGFloat? {
            guard let column = proposal.width else { return nil }
            let widest = subviews.dropFirst().map { $0.sizeThatFits(.unspecified).width }.max() ?? 0
            return max(column, widest.rounded(.up))
        }
    }

    /// The web's #2b3335 and #1a1f20.
    private static let top = Color(.sRGB, red: 0x2B / 255, green: 0x33 / 255, blue: 0x35 / 255)
    private static let foot = Color(.sRGB, red: 0x1A / 255, green: 0x1F / 255, blue: 0x20 / 255)
}
