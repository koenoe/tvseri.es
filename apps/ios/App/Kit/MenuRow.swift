import SwiftUI

/// A menu row (the boards' `.mrow`): a glyph in a soft square, a name, an
/// optional line under it and a trailing mark. Settings' list and its
/// sidebar draw every row with it; the label goes inside a `Button` or a
/// `Link` with `.buttonStyle(.menuRow)`.
struct MenuRowLabel: View {
    enum Accessory {
        case none
        /// Pushes a page.
        case chevron
        /// Opens a page on the website.
        case external
    }

    enum Tone {
        case normal
        /// Sign out: no square, the glyph at white/60, the name at white/80.
        case quiet
    }

    let glyph: Glyph
    let title: String
    var subtitle: String?
    /// A line still to come: a ghost in its place, so the row keeps its height.
    var subtitlePending = false
    /// The website rows' lines wrap; a data line stays on one.
    var subtitleLineLimit: Int? = 1
    var accessory: Accessory = .none
    var tone: Tone = .normal
    var selected = false

    var body: some View {
        HStack(spacing: 14) {
            GlyphIcon(glyph: glyph)
                .foregroundStyle(tone == .quiet ? .white.opacity(0.6) : .white)
                .frame(width: Self.iconBox, height: Self.iconBox)
                .background(.white.opacity(tone == .quiet ? 0 : 0.08), in: .rect(cornerRadius: 9))
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(tone == .quiet ? 0.8 : 1))
                    .lineLimit(1)
                if subtitlePending {
                    GhostLine(.meta, width: .points(140))
                        .ghostPulse()
                } else if let subtitle, !subtitle.isEmpty {
                    Text(subtitle)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(subtitleLineLimit)
                        .fixedSize(horizontal: false, vertical: subtitleLineLimit == nil)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            switch accessory {
            case .none:
                EmptyView()
            case .chevron:
                GlyphIcon(glyph: .chevronRight13, size: 14)
                    .foregroundStyle(.white.opacity(0.4))
                    .accessibilityHidden(true)
            case .external:
                GlyphIcon(glyph: .external16)
                    .foregroundStyle(.white.opacity(0.4))
                    .accessibilityHidden(true)
            }
        }
        .padding(Spacing.s12)
        .frame(minHeight: hasLine ? 64 : 52)
        .background(.white.opacity(selected ? 0.1 : 0), in: .rect(cornerRadius: 14))
        .contentShape(.rect(cornerRadius: 14))
        // The name is the row's label, so "Sign out" finds it; its line
        // follows as the value.
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: title))
        .accessibilityValue(Text(verbatim: subtitlePending ? "" : subtitle ?? ""))
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityHint(accessory == .external ? Text(.opensOnTheWebsite) : Text(verbatim: ""))
    }

    /// The gap between rows, so their squares never touch.
    static let spacing: CGFloat = 6
    private static let iconBox: CGFloat = 32

    private var hasLine: Bool {
        subtitlePending || !(subtitle ?? "").isEmpty
    }
}

/// A menu row's press: the row's fill shows while held.
struct MenuRowButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(.white.opacity(configuration.isPressed ? 0.05 : 0), in: .rect(cornerRadius: 14))
            .contentShape(.rect(cornerRadius: 14))
    }
}

extension ButtonStyle where Self == MenuRowButtonStyle {
    static var menuRow: MenuRowButtonStyle { MenuRowButtonStyle() }
}
