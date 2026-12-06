import SwiftUI

/// A Remote section's head (`SectionHead.tsx`): a 1 pt rule, then the
/// 13 pt glyph and the overline, its note at the trailing end ("SEASON 4 ·
/// Airing weekly", "THIS SERIES"). VoiceOver reads it as the section's
/// header.
struct SectionHead: View {
    let title: Text
    let glyph: Glyph
    var note: Text?

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            Image(glyph.image(bold: legibility == .bold))
            title
                .textCase(.uppercase)
                .kitFont(.overline)
            Spacer(minLength: Spacing.s8)
            if let note {
                note.kitFont(.caption)
            }
        }
        .foregroundStyle(Color.rkW64)
        .padding(.horizontal, Spacing.s4)
        .padding(.top, Spacing.s8)
        .overlay(alignment: .top) {
            Rectangle()
                .fill(Color.rkLine)
                .frame(height: 1)
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
