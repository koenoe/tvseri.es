import SwiftUI

/// The web's section header: the name in title2, then a 2 pt white/8 rule
/// running to the edge, 44 tall (`SectionHead`). A row's header (Home's
/// rows, `RowHeader`) has no rule and is the title's line box only, as the
/// web draws it in every width (owner, 7 Dec: production wins over the
/// boards' rule). A subtitle ("Loved by the few who found them") sits beside
/// the name on the name's baseline, open wide only: the web draws it from 768
/// and phones have no room for it.
struct SectionHeader: View {
    enum Style {
        /// `SectionHead`: the rule, 44 tall.
        case section
        /// `RowHeader`: the words alone.
        case row
    }

    private let title: Text
    private let subtitle: String
    private let subtitleGlyph: Glyph?
    private var style = Style.section

    @Environment(\.pose) private var pose

    init(title: LocalizedStringResource) {
        self.title = Text(title)
        subtitle = ""
        subtitleGlyph = nil
    }

    /// A name the server wrote ("Top Picks for November"), and its subtitle.
    init(verbatim title: String, subtitle: String = "", subtitleGlyph: Glyph? = nil, style: Style = .section) {
        self.title = Text(verbatim: title)
        self.subtitle = subtitle
        self.subtitleGlyph = subtitleGlyph
        self.style = style
    }

    var body: some View {
        switch style {
        case .section:
            HStack(alignment: .center, spacing: Spacing.s16) {
                words
                    // The words take the width they need first; the rule gets
                    // the rest, so it never makes the name wrap early.
                    .layoutPriority(1)
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 2)
                    .clipShape(.rect(cornerRadius: 2))
                    .accessibilityHidden(true)
            }
            .frame(minHeight: 44)
        case .row:
            words
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var words: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s20) {
            title
                .kitFont(.title2)
                .foregroundStyle(.white)
                .lineLimit(1)
                .accessibilityAddTraits(.isHeader)
            if pose == .wide, !subtitle.isEmpty {
                subtitleLine
            }
        }
    }

    /// body-sm white/60, its 13 pt symbol centred on the words (`RowHeader`).
    private var subtitleLine: some View {
        HStack(alignment: .center, spacing: Spacing.iconGap) {
            if let subtitleGlyph {
                GlyphIcon(glyph: subtitleGlyph, size: 13, textStyle: .footnote)
                    .accessibilityHidden(true)
            }
            Text(verbatim: subtitle)
                .kitFont(.bodySm)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
    }
}
