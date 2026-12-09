import SwiftUI

/// The description (the web's `ReadMoreText` in the hero): three lines in
/// every pose, five at the accessibility text sizes (`synopsis`, 14/22 at
/// white/85 on phones and 16/28 at white/80 open wide, the web's
/// `HERO_DESCRIPTION_TEXT`), with Read more under them when the words
/// don't fit. Truncation is measured synchronously inside `HeroDescriptionLayout`
/// so "Read more" never pops in a frame late and shifts the hero.
struct HeroDescription: View {
    let text: String
    let onReadMore: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.kitWide) private var wide
    @State private var clampedHeight: CGFloat = 0
    @State private var fullHeight: CGFloat = 0

    private var isTruncated: Bool {
        fullHeight > clampedHeight + 1
    }

    var body: some View {
        let lines = typeSize.isAccessibilitySize ? 5 : 3
        HeroDescriptionLayout {
            Text(text)
                .kitFont(.synopsis)
                .foregroundStyle(.white.opacity(wide ? 0.8 : 0.85))
                .lineLimit(lines)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { clampedHeight = $0 }

            // Hidden full-height probe measured synchronously at the exact same width.
            Text(text)
                .kitFont(.synopsis)
                .fixedSize(horizontal: false, vertical: true)
                .hidden()
                .allowsHitTesting(false)
                .accessibilityHidden(true)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { fullHeight = $0 }

            // Framed to accept a 0×0 proposal and `.clipped()` so when the text
            // isn't truncated, "Read more" draws zero pixels (never overlapping
            // the synopsis text) and takes zero hit area.
            Button(action: onReadMore) {
                Text(.readMore)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 32)
                    .padding(.vertical, 6)
                    .contentShape(.rect)
                    .padding(.vertical, -6)
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .clipped()
            .accessibilityHidden(!isTruncated)
        }
    }
}

/// Synchronously compares clamped text height against unclamped full height in
/// `sizeThatFits` and places the "Read more" button only when truncated (zero
/// frame-1 vertical jump).
private struct HeroDescriptionLayout: Layout {
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 3 else { return .zero }
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
        let textProposal = ProposedViewSize(width: width, height: nil)
        let clamped = subviews[0].sizeThatFits(textProposal)
        let full = subviews[1].sizeThatFits(textProposal)
        let truncated = full.height > clamped.height + 1
        let button = truncated ? subviews[2].sizeThatFits(.unspecified) : .zero
        return CGSize(
            width: width ?? max(clamped.width, button.width),
            height: clamped.height + button.height
        )
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 3 else { return }
        let textProposal = ProposedViewSize(width: bounds.width, height: nil)
        let clamped = subviews[0].sizeThatFits(textProposal)
        let full = subviews[1].sizeThatFits(textProposal)
        let truncated = full.height > clamped.height + 1

        subviews[0].place(
            at: CGPoint(x: bounds.minX, y: bounds.minY),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: bounds.width, height: clamped.height)
        )
        // Probe stays hidden at real column width so `fullHeight` reports the
        // true unwrapped height for VoiceOver truncation detection.
        subviews[1].place(
            at: CGPoint(x: bounds.minX, y: bounds.minY),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: bounds.width, height: full.height)
        )
        if truncated {
            let button = subviews[2].sizeThatFits(.unspecified)
            subviews[2].place(
                at: CGPoint(x: bounds.minX, y: bounds.minY + clamped.height),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: button.width, height: button.height)
            )
        } else {
            // Collapse & park outside visible frame so it never draws or intercepts taps.
            subviews[2].place(
                at: CGPoint(x: bounds.minX, y: bounds.minY),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: 0, height: 0)
            )
        }
    }
}
