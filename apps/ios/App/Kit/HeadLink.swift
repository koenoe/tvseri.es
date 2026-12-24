import SwiftUI

/// Web `HeadLink` (`blocks/HeadLink.tsx`): `bodySm` medium label with trailing
/// `13 pt` chevron in `white/60`, preserving a full `44 pt` tap target while
/// keeping header height crisp. A section head's one link on every screen
/// (the Library's lanes, a person's Career and Awards: ACTION-AUDIT KT7).
struct HeadLink: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s4) {
                Text(title)
                    .kitFont(.bodySm, weight: .medium)
                    .lineLimit(1)
                GlyphIcon(glyph: .chevronRight13, size: 13, textStyle: .subheadline, weight: .medium)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white.opacity(0.6))
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(.vertical, -Spacing.s12)
        .accessibilityIdentifier("profile-head-link")
    }
}
