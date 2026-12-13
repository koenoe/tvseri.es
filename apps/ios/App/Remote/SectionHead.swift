import SwiftUI

/// A Remote section's head (`SectionHead.tsx`): a 1 pt rule, then the
/// 13 pt glyph and the overline, its note at the trailing end ("SEASON 4 ·
/// Airing weekly", "THIS SERIES"). VoiceOver reads it as the section's
/// header.
struct SectionHead: View {
    let title: Text
    var glyph: Glyph? = nil
    var systemName: String? = nil
    var note: Text?

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            if let systemName {
                IconLine(systemName: systemName, font: .overline) { words }
            } else {
                IconLine(glyph, size: glyph?.pointSize ?? 0, font: .overline) { words }
            }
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

    private var words: some View {
        title
            .textCase(.uppercase)
            .kitFont(.overline)
    }
}
