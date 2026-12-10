import SwiftUI

/// The web's section header: the name in title2, then a 2 pt white/8 rule
/// running to the edge, 44 tall (`SectionHead`). A row's header (Home's
/// rows, `RowHeader`) has no rule and is the title's line box only, as the
/// web draws it in every width (owner, 7 Dec: production wins over the
/// boards' rule). A subtitle ("Loved by the few who found them") sits beside
/// the name on the name's baseline, open wide only: the web draws it from 768
/// and phones have no room for it. A row's link ("Calendar", "Your profile")
/// sits at the line's end, as the web's `RowHeader` actions; under the words
/// when the line can't hold both (large text sizes).
struct SectionHeader<Action: View>: View {
    enum Style {
        /// `SectionHead`: the rule, 44 tall.
        case section
        /// `RowHeader`: the words alone.
        case row
    }

    private let title: Text
    /// The web's count chip after the name ("67": a person's Series).
    private var count: String?
    private let subtitle: String
    private let subtitleGlyph: Glyph?
    private var style = Style.section
    private let action: Action?

    @Environment(\.pose) private var pose

    /// A row's header with its link at the end of the line; `.section`
    /// keeps the rule between the words and the link (a person's "All 26 ›").
    init(
        verbatim title: String,
        subtitle: String = "",
        subtitleGlyph: Glyph? = nil,
        style: Style = .row,
        @ViewBuilder action: () -> Action
    ) {
        self.title = Text(verbatim: title)
        self.subtitle = subtitle
        self.subtitleGlyph = subtitleGlyph
        self.style = style
        self.action = action()
    }

    var body: some View {
        if let action {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: Spacing.s16) {
                    words
                        .fixedSize(horizontal: true, vertical: false)
                    if style == .section {
                        rule
                    } else {
                        Spacer(minLength: Spacing.s8)
                    }
                    action
                        .fixedSize(horizontal: true, vertical: false)
                }
                .frame(minHeight: style == .section ? 44 : nil)
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    words
                    action
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            plain
        }
    }

    @ViewBuilder private var plain: some View {
        switch style {
        case .section:
            HStack(alignment: .center, spacing: Spacing.s16) {
                words
                    // The words take the width they need first; the rule gets
                    // the rest, so it never makes the name wrap early.
                    .layoutPriority(1)
                rule
            }
            .frame(minHeight: 44)
        case .row:
            words
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var rule: some View {
        Rectangle()
            .fill(.white.opacity(0.08))
            .frame(height: 2)
            .clipShape(.rect(cornerRadius: 2))
            .accessibilityHidden(true)
    }

    private var words: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s20) {
            HStack(alignment: .center, spacing: Spacing.s12) {
                title
                    .kitFont(.title2)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                if let count {
                    Text(verbatim: count)
                        .kitFont(.caption, weight: .semibold)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.horizontal, Spacing.s8)
                        .frame(height: 24)
                        .background(.white.opacity(0.1), in: .capsule)
                }
            }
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

extension SectionHeader where Action == EmptyView {
    init(title: LocalizedStringResource, count: String? = nil) {
        self.title = Text(title)
        self.count = count
        subtitle = ""
        subtitleGlyph = nil
        action = nil
    }

    /// A name the server wrote ("Top Picks for November"), and its subtitle.
    init(verbatim title: String, subtitle: String = "", subtitleGlyph: Glyph? = nil, style: Style = .section) {
        self.title = Text(verbatim: title)
        count = nil
        self.subtitle = subtitle
        self.subtitleGlyph = subtitleGlyph
        self.style = style
        action = nil
    }
}
