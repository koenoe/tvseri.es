import SwiftUI

/// The web's section header: the name in title2, then a 2 pt white/8 rule
/// running to the edge. A subtitle ("Loved by the few who found them") sits
/// beside the name on the name's baseline, open wide only: the web draws it
/// from 768 and phones have no room for it (`RowHeader`).
struct SectionHeader: View {
    private let title: Text
    private let subtitle: String
    private let subtitleGlyph: Glyph?

    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility

    init(title: LocalizedStringResource) {
        self.title = Text(title)
        subtitle = ""
        subtitleGlyph = nil
    }

    /// A name the server wrote ("Top Picks for November"), and its subtitle.
    init(verbatim title: String, subtitle: String = "", subtitleGlyph: Glyph? = nil) {
        self.title = Text(verbatim: title)
        self.subtitle = subtitle
        self.subtitleGlyph = subtitleGlyph
    }

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s16) {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s20) {
                title
                    .kitFont(.title2)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                if pose == .wide, !subtitle.isEmpty {
                    subtitleLine
                }
            }
            // The words take the width they need first; the rule gets the
            // rest, so it never makes the name wrap early.
            .layoutPriority(1)
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 2)
                .clipShape(.rect(cornerRadius: 2))
                .accessibilityHidden(true)
        }
        .frame(minHeight: 44)
    }

    /// body-sm white/60, its 13 pt icon centred on the words (`RowHeader`).
    private var subtitleLine: some View {
        HStack(alignment: .center, spacing: Spacing.iconGap) {
            if let subtitleGlyph {
                Image(subtitleGlyph.image(bold: legibility == .bold))
                    .accessibilityHidden(true)
            }
            Text(verbatim: subtitle)
                .kitFont(.bodySm)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
    }
}
