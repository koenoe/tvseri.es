import SwiftUI

/// The menu rows' shared measures.
enum MenuRow {
    /// The gap between rows, so their squares never touch (owner, 9 Dec:
    /// airy rows). Every stack of menu rows uses it.
    static let spacing: CGFloat = 6
    /// A one-line row's height; 64 with a line under the name.
    static let minHeight: CGFloat = 52
    /// The glyph's soft square.
    static let iconBox: CGFloat = 32
    /// Between the name and the line under it.
    static let lineGap: CGFloat = 3
    /// The row's inset on every side (`menuRowFrame`).
    static let inset = Spacing.s12
    /// Above and below a row where the whole menu should show (the
    /// Library's, held tall): rows of 48 in place of 56
    static let snugInset = Spacing.s8
    /// A card's (`MenuRowLabel.isCard`): its inset and the gap between two.
    static let cardInset = Spacing.s16
    static let cardSpacing = Spacing.s8

    /// A row's height as `MenuRowLabel` lays it out at `typeSize` on a
    /// screen of `displayScale`, its name on one line: its inset around the
    /// taller of the square and the name (with its line under it). For a
    /// sheet's first detent, before its rows have measured themselves
    /// (`SignInSheet`).
    static func height(withLine: Bool, typeSize: DynamicTypeSize, displayScale: CGFloat) -> CGFloat {
        let name = KitFont.bodySm.laidOutLineBox(wide: false, weight: .medium, typeSize: typeSize, displayScale: displayScale)
        let line = withLine ? lineGap + KitFont.meta.laidOutLineBox(wide: false, typeSize: typeSize, displayScale: displayScale) : 0
        return inset * 2 + max(iconBox, name + line)
    }
}

/// A menu row (the boards' `.mrow`): a glyph in a soft square, a name, an
/// optional line under it and whatever the row ends with. Settings (its list
/// and sidebar) and the Library's menu draw every
/// row with it; the label goes inside a `Button` or a `Link`.
struct MenuRowLabel<Trailing: View>: View {
    enum Tone {
        case normal
        /// Sign out: no square, the glyph at white/60, the name at white/80.
        case quiet
    }

    let glyph: Glyph
    /// The hub's destination marks come at mixed sizes, so each is fitted to
    /// one box; Settings' 18-point marks draw at their own size.
    var glyphFit: CGSize?
    /// A brand's mark in its own colours in place of the glyph (Google's G
    /// on the other ways to sign in).
    var mark: ImageResource?
    let title: String
    /// The other ways to sign in wrap their names at large text sizes.
    var titleLineLimit: Int? = 1
    var subtitle: String?
    /// A line still to come: a ghost in its place, so the row keeps its height.
    var subtitlePending = false
    /// The website rows' lines wrap; a data line stays on one.
    var subtitleLineLimit: Int? = 1
    var tone: Tone = .normal
    var selected = false
    /// The web's row on a phone: on a card of its own, its glyph quiet and
    /// without the square. For a list that is a page (Settings closed and
    /// held tall); a menu's rows lie on the menu's surface.
    var isCard = false
    /// Above and below the row: `MenuRow.snugInset` in a long menu
    var verticalInset = MenuRow.inset
    /// What VoiceOver reads after the name; the line under it by default.
    var accessibilityValue: String?
    var accessibilityHint: Text?
    @ViewBuilder let trailing: Trailing

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: 14) {
            icon
                .foregroundStyle(isQuiet ? .white.opacity(0.6) : .white)
                .frame(width: isCard ? 20 : MenuRow.iconBox, height: isCard ? 20 : MenuRow.iconBox)
                .background(.white.opacity(isQuiet ? 0 : 0.08), in: .rect(cornerRadius: 9))
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: MenuRow.lineGap) {
                Text(title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(tone == .quiet ? 0.8 : 1))
                    .lineLimit(titleLineLimit)
                    .fixedSize(horizontal: false, vertical: titleLineLimit == nil)
                // The line streams in: its ghost, then the words, each
                // change a swap in place
                ZStack(alignment: .topLeading) {
                    if subtitlePending {
                        GhostLine(.meta, width: .points(140))
                            .ghostPulse()
                            .transition(Swap.transition(reduceMotion: reduceMotion))
                    } else if let subtitle, !subtitle.isEmpty {
                        Text(subtitle)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(subtitleLineLimit)
                            .fixedSize(horizontal: false, vertical: subtitleLineLimit == nil)
                            .id(subtitle)
                            .transition(Swap.transition(reduceMotion: reduceMotion))
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            trailing
        }
        .padding(isCard ? MenuRow.cardInset - MenuRow.inset : 0)
        .menuRowFrame(selected: selected, minHeight: hasLine ? 64 : min(MenuRow.minHeight, MenuRow.iconBox + 2 * verticalInset), vertical: verticalInset)
        .background(.white.opacity(isCard && tone == .normal ? 0.04 : 0), in: .rect(cornerRadius: 14))
        // The name is the row's label, so "Sign out" finds it; its line
        // follows as the value.
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: title))
        .accessibilityValue(Text(verbatim: accessibilityValue ?? (subtitlePending ? "" : subtitle ?? "")))
        .accessibilityAddTraits(selected ? .isSelected : [])
        .accessibilityHint(accessibilityHint ?? Text(verbatim: ""))
    }

    @ViewBuilder
    private var icon: some View {
        if let mark {
            Image(mark)
                .resizable()
                .scaledToFit()
                .frame(width: 18, height: 18)
        } else if let glyphFit {
            GlyphIcon(glyph: glyph, fitting: glyphFit)
        } else {
            GlyphIcon(glyph: glyph)
        }
    }

    private var isQuiet: Bool { isCard || tone == .quiet }

    private var hasLine: Bool {
        subtitlePending || !(subtitle ?? "").isEmpty
    }
}

/// How a Settings row ends.
enum MenuRowAccessory {
    case none
    /// Pushes a page.
    case chevron
    /// Opens a page on the website.
    case external
}

extension MenuRowLabel where Trailing == MenuRowAccessoryMark {
    /// A Settings row: the mark for what it does at its end.
    init(
        glyph: Glyph,
        title: String,
        subtitle: String? = nil,
        subtitlePending: Bool = false,
        subtitleLineLimit: Int? = 1,
        accessory: MenuRowAccessory = .none,
        tone: Tone = .normal,
        selected: Bool = false,
        isCard: Bool = false
    ) {
        self.init(
            glyph: glyph,
            title: title,
            subtitle: subtitle,
            subtitlePending: subtitlePending,
            subtitleLineLimit: subtitleLineLimit,
            tone: tone,
            selected: selected,
            isCard: isCard,
            accessibilityHint: accessory == .external ? Text(.opensOnTheWebsite) : nil
        ) {
            MenuRowAccessoryMark(accessory: accessory, opacity: isCard ? 0.6 : 0.4)
        }
    }
}

struct MenuRowAccessoryMark: View {
    let accessory: MenuRowAccessory
    var opacity = 0.4

    var body: some View {
        switch accessory {
        case .none:
            EmptyView()
        case .chevron:
            GlyphIcon(glyph: .chevronRight13, size: 14)
                .foregroundStyle(.white.opacity(opacity))
                .accessibilityHidden(true)
        case .external:
            GlyphIcon(glyph: .external16)
                .foregroundStyle(.white.opacity(opacity))
                .accessibilityHidden(true)
        }
    }
}

extension View {
    /// A menu row's box: 12 in on every side, at least `minHeight` tall, the
    /// shown row on a white/10 rounded-14 fill. The menus and every side
    /// panel (History's months) draw their rows in it, so they read as one
    /// list (owner, 9 Dec: airy rows, one style).
    func menuRowFrame(selected: Bool, minHeight: CGFloat = MenuRow.minHeight, vertical: CGFloat = MenuRow.inset) -> some View {
        padding(.horizontal, MenuRow.inset)
            .padding(.vertical, vertical)
            .frame(minHeight: minHeight)
            .background(Color.white.opacity(selected ? 0.1 : 0), in: .rect(cornerRadius: 14))
            .contentShape(.rect(cornerRadius: 14))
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
