import SwiftUI

/// A small icon before its words, the one way every "icon + words" line is
/// drawn (owner, 12 Dec: the rows were wonky): the web's `Fact` and
/// `MetaItem`. The icon sits centred in a fixed slot, so the words start at
/// the same x whichever glyph leads them (an SF Symbol was framed at its
/// drawn box, a line glyph at its whole point size), and the slot is
/// centred on the words' first line box, so a line that wraps keeps its
/// icon beside the first line, not between them. Slot and line box scale
/// with Dynamic Type along with the words.
///
/// The slot is the glyph's live box (`slotShare` of its point size, what
/// both kinds draw), not the web's whole 13 px box: the words keep the room
/// the SF rows had, where 2 pt more pushed a fact onto a second line on
/// the closed Duo (Cranston's "Born …", 12 Dec). A line glyph's transparent
/// margin overhangs the slot.
///
/// The words carry their own type (`kitFont`) with the `font` and
/// `lineHeight` passed here, which give the first line's box. Pills,
/// capsules and buttons that hug their label keep their own layout.
struct IconLine<Words: View>: View {
    private let mark: Mark?
    private let size: CGFloat
    private let font: KitFont
    private let lineHeight: CGFloat?
    private let gap: CGFloat
    private let iconWeight: Font.Weight
    private let iconStyle: AnyShapeStyle?
    private let frame: String
    private let words: Words

    @Environment(\.kitWide) private var wide
    @Environment(\.dynamicTypeSize) private var typeSize

    /// What a glyph draws of its point size: Lucide's 20 of 24 units.
    static var slotShare: CGFloat { 20 / 24 }

    private enum Mark {
        case glyph(Glyph)
        case symbol(String)
    }

    /// - Parameters:
    ///   - size: the icon's point size; its slot is the drawn share of it.
    ///   - font: the words' token, for the first line's box.
    ///   - lineHeight: the words' own line box where they set one.
    ///   - iconStyle: the icon's colour where it differs from the words'.
    ///   - frame: debug builds record the icon's and the words' frames under
    ///     this name (`-icon`, `-text`) for the layout tests.
    init(
        _ glyph: Glyph?,
        size: CGFloat = 13,
        font: KitFont = .meta,
        lineHeight: CGFloat? = nil,
        gap: CGFloat = Spacing.iconGap,
        iconWeight: Font.Weight = .regular,
        iconStyle: AnyShapeStyle? = nil,
        frame: String = "",
        @ViewBuilder words: () -> Words
    ) {
        self.init(
            mark: glyph.map(Mark.glyph),
            size: size,
            font: font,
            lineHeight: lineHeight,
            gap: gap,
            iconWeight: iconWeight,
            iconStyle: iconStyle,
            frame: frame,
            words: words()
        )
    }

    /// An SF Symbol the glyph set has no drawing for.
    init(
        systemName: String,
        size: CGFloat = 13,
        font: KitFont = .meta,
        lineHeight: CGFloat? = nil,
        gap: CGFloat = Spacing.iconGap,
        iconWeight: Font.Weight = .regular,
        iconStyle: AnyShapeStyle? = nil,
        frame: String = "",
        @ViewBuilder words: () -> Words
    ) {
        self.init(
            mark: .symbol(systemName),
            size: size,
            font: font,
            lineHeight: lineHeight,
            gap: gap,
            iconWeight: iconWeight,
            iconStyle: iconStyle,
            frame: frame,
            words: words()
        )
    }

    private init(
        mark: Mark?,
        size: CGFloat,
        font: KitFont,
        lineHeight: CGFloat?,
        gap: CGFloat,
        iconWeight: Font.Weight,
        iconStyle: AnyShapeStyle?,
        frame: String,
        words: Words
    ) {
        self.mark = mark
        self.size = size
        self.font = font
        self.lineHeight = lineHeight
        self.gap = gap
        self.iconWeight = iconWeight
        self.iconStyle = iconStyle
        self.frame = frame
        self.words = words
    }

    var body: some View {
        let textStyle = font.spec(wide: wide).textStyle
        let slot = GlyphIcon.scaled(size * Self.slotShare, textStyle: textStyle, typeSize: typeSize)
        let line = font.lineBox(wide: wide, lineHeight: lineHeight, typeSize: typeSize)
        // The icon beside the words rather than in a stack with them, so the
        // line keeps the words' baselines for a row that aligns by them; one
        // tree with or without an icon, so words that lose theirs (a fold)
        // move rather than being drawn anew.
        words
            .recordsIconLineFrame(frame, "-text")
            .padding(.leading, mark == nil ? 0 : slot + gap)
            .overlay(alignment: .topLeading) {
                if let mark {
                    icon(mark, textStyle: textStyle)
                        .recordsIconLineFrame(frame, "-icon")
                        .frame(width: slot, height: line)
                        .modifier(IconTint(style: iconStyle))
                        .accessibilityHidden(true)
                }
            }
    }

    @ViewBuilder
    private func icon(_ mark: Mark, textStyle: Font.TextStyle) -> some View {
        switch mark {
        case let .glyph(glyph):
            GlyphIcon(glyph: glyph, size: size, textStyle: textStyle, weight: iconWeight)
        case let .symbol(name):
            GlyphIcon(systemName: name, size: size, textStyle: textStyle, weight: iconWeight)
        }
    }
}

/// The icon's own colour, where it differs from the words'.
private struct IconTint: ViewModifier {
    let style: AnyShapeStyle?

    func body(content: Content) -> some View {
        if let style {
            content.foregroundStyle(style)
        } else {
            content
        }
    }
}

private extension View {
    @ViewBuilder func recordsIconLineFrame(_ name: String, _ part: String) -> some View {
        if name.isEmpty {
            self
        } else {
            recordsSnapshotFrame(name + part)
        }
    }
}
