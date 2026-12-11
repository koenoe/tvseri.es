import SwiftUI

/// The description (the web's `ReadMoreText` in the hero): three lines in
/// every pose, five at the accessibility text sizes (`synopsis`, 14/22 at
/// white/85 on phones and 16/28 at white/80 open wide, the web's
/// `HERO_DESCRIPTION_TEXT`), with Read more under them when the words
/// don't fit. Truncation is measured synchronously inside `HeroDescriptionLayout`
/// so "Read more" never pops in a frame late and shifts the hero.
///
/// The block is always the clamp's lines and Read more's row (28: the web's
/// 8 pt gap and 20 pt line) tall: the loading hero can't know the synopsis's
/// length, and the hero hangs from its foot, so a shorter block would drop
/// everything above it as the series lands. A short synopsis leaves that
/// room empty under it, then the hero's one step to the rating.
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
                .recordsSnapshotFrame("hero-synopsis")
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { clampedHeight = $0 }

            // Hidden full-height probe measured synchronously at the exact same width.
            Text(text)
                .kitFont(.synopsis)
                .fixedSize(horizontal: false, vertical: true)
                .hidden()
                .allowsHitTesting(false)
                .accessibilityHidden(true)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { fullHeight = $0 }


            // The web's row: an 8 pt gap and a 20 pt line (`heroDescriptionClass`);
            // its target takes the gap above and reaches 8 into the step below.
            // Framed to accept a 0×0 proposal and `.clipped()` so when the text
            // isn't truncated, "Read more" draws zero pixels (never overlapping
            // the synopsis text) and takes zero hit area.
            Button(action: onReadMore) {
                Text(.readMore)
                    .kitFont(.bodySm, weight: .medium, lineHeight: 20)
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 20)
                    .padding(.top, Spacing.s8)
                    .padding(.bottom, Spacing.s8)
                    .contentShape(.rect)
                    .padding(.bottom, -Spacing.s8)
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .clipped()
            .allowsHitTesting(isTruncated)
            .accessibilityHidden(!isTruncated)

            // The clamp's room: as many lines as it keeps, whatever the text.
            Text(Array(repeating: "M", count: lines).joined(separator: "\n"))
                .kitFont(.synopsis)
                .fixedSize(horizontal: false, vertical: true)
                .hidden()
                .accessibilityHidden(true)
        }
    }
}

/// Synchronously compares clamped text height against unclamped full height in
/// `sizeThatFits` and places the "Read more" button only when truncated, in
/// a box that is always the clamp's lines and Read more's row tall.
private struct HeroDescriptionLayout: Layout {
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 4 else { return .zero }
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
        let textProposal = ProposedViewSize(width: width, height: nil)
        let clamped = subviews[0].sizeThatFits(textProposal)
        let room = subviews[3].sizeThatFits(textProposal)
        let button = subviews[2].sizeThatFits(.unspecified)
        return CGSize(
            width: width ?? max(clamped.width, button.width),
            height: max(clamped.height, room.height) + button.height
        )
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 4 else { return }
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
        subviews[3].place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(width: bounds.width, height: nil))
    }
}
