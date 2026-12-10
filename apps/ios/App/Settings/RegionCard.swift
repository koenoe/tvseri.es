import Core
import SwiftUI

/// The region, first on Streaming services (the board's region card): its
/// flag and name, why it's this one, and Change, which opens the country
/// list in the card.
struct RegionCard: View {
    let page: SettingsServices
    @Binding var picking: Bool
    let onPick: (String) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction

    private var ghost: Bool { redaction.contains(.placeholder) }

    private var lineText: some View {
        Text(page.region.line)
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.6))
            .fixedSize(horizontal: false, vertical: true)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: Spacing.s12) {
                Text(verbatim: CountryFlag.emoji(page.region.code))
                    .font(.system(size: 24))
                    // A fixed box: the skeleton's redacted flag keeps its width.
                    .frame(width: 32, height: 32)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    // `RegionCard`'s name: `text-title-3`, one line (`max-md:truncate`).
                    Text(page.region.name)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    // Redacted text sets narrower than drawn text, so the
                    // ghost could wrap a line fewer: the drawn line, unseen,
                    // sizes the box and the ghost bars sit in it.
                    lineText
                        .opacity(ghost ? 0 : 1)
                        .unredacted()
                        .overlay(alignment: .topLeading) {
                            if ghost { lineText }
                        }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .combine)
                Button {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { picking.toggle() }
                } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .search16, textStyle: .subheadline)
                        Text(.regionChange)
                    }
                    // Sized as drawn in the skeleton too: the capsule hides
                    // the label itself (its ghost face).
                    .unredacted()
                }
                .buttonStyle(.borderedCapsule(.sm, active: picking))
                .accessibilityValue(Text(verbatim: page.region.name))
            }
            if picking {
                CountryPicker(countries: page.countries, selected: page.region.code, onPick: onPick)
                    .transition(.opacity)
            }
        }
        .padding(Spacing.cardPad)
        .frame(maxWidth: .infinity, alignment: .leading)
        .settingsCard()
    }
}
