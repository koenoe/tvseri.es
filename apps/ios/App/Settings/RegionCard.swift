import Core
import SwiftUI

/// The region, first on Streaming services (the board's region card): its
/// flag and name, why it's this one, and Change, which opens the country
/// list in the card.
struct RegionCard: View {
    let page: SettingsServices
    @Binding var picking: Bool
    let onPick: (String) -> Void

    static let lineFrame = "region-line"
    static let changeFrame = "region-change"

    /// Below this the card is the web's phone grid (`REGION_CARD_CLASS`):
    /// flag, name and Change on the first row, the line under them at the
    /// card's width. Beside the name and Change it ran to four lines in the
    /// Settings sheet (owner, 16 Dec); from here it fits in two.
    private static let lineBesideMinWidth: CGFloat = 560

    @State private var width: CGFloat = 0
    private var lineBelow: Bool { width < Self.lineBesideMinWidth }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction

    private var ghost: Bool { redaction.isGhost }

    private var lineText: some View {
        Text(page.region.line)
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.6))
            .fixedSize(horizontal: false, vertical: true)
    }

    // Redacted text sets narrower than drawn text, so the ghost could wrap a
    // line fewer: the drawn line, unseen, sizes the box and the ghost bars
    // sit in it.
    private var line: some View {
        lineText
            .opacity(ghost ? 0 : 1)
            .unredacted()
            .overlay(alignment: .topLeading) {
                if ghost { lineText }
            }
            .recordsSnapshotFrame(Self.lineFrame)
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
                    if !lineBelow { line }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                // One element in either layout: the name, then the line
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: "\(page.region.name), \(page.region.line)"))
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
                .recordsSnapshotFrame(Self.changeFrame)
            }
            if lineBelow {
                // Spoken with the name (above)
                line.accessibilityHidden(true)
            }
            if picking {
                CountryPicker(countries: page.countries, selected: page.region.code, onPick: onPick)
                    .transition(.opacity)
            }
        }
        .padding(Spacing.cardPad)
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .settingsCard()
    }
}
