import CoreText
import Synchronization
import SwiftUI
import UIKit

extension EnvironmentValues {
    /// The web's second column (≥ 768 pt), set once at the root from the
    /// window's width (`windowLayout()`): the Duo open wide, never closed or
    /// held tall.
    @Entry var kitWide = false
}

extension View {
    /// A kit type token: the face, its size for this width scaled by Dynamic
    /// Type, the web's line height and tracking, and Bold Text honoured.
    /// `weight` replaces the token's own where the web does (labels at 500).
    /// `lineHeight` replaces the token's line box where the web sets its own
    /// (`text-caption/none`, `leading-5`), scaling with it. `size` and
    /// `tracking` (em) replace the token's where the web sets an arbitrary
    /// value (`text-[15px]`, `tracking-[-0.03em]`); the token keeps its
    /// face and text style.
    func kitFont(
        _ token: KitFont,
        weight: Font.Weight? = nil,
        size: CGFloat? = nil,
        lineHeight: CGFloat? = nil,
        tracking: CGFloat? = nil,
        evenLines: Bool = false
    ) -> some View {
        modifier(KitText(token: token, weight: weight, size: size, lineHeight: lineHeight, tracking: tracking, evenLines: evenLines))
    }
}

extension KitFont {
    /// One line's box as `kitFont` lays it out: the token's line height
    /// (or the place's own) at this width, scaled by Dynamic Type.
    func lineBox(wide: Bool, lineHeight: CGFloat? = nil, typeSize: DynamicTypeSize) -> CGFloat {
        let spec = spec(wide: wide)
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        return UIFontMetrics(forTextStyle: spec.textStyle.uiKit).scaledValue(for: lineHeight ?? spec.lineHeight, compatibleWith: traits)
    }

    /// One line's box as a `Text` in `kitFont` lays it out on a screen of
    /// `displayScale`: the face's own line rounded up to the pixel grid, as
    /// `Text` sizes itself, plus the leading `kitFont` adds. For a height
    /// worked out before the text has laid out (`MenuRow.height`).
    func laidOutLineBox(wide: Bool, weight: Font.Weight? = nil, typeSize: DynamicTypeSize, displayScale: CGFloat) -> CGFloat {
        let spec = spec(wide: wide)
        let face = Self.uiFont(face: spec.face, size: spec.size, weight: weight ?? spec.weight, textStyle: spec.textStyle, typeSize: typeSize, legibility: nil).lineHeight
        let scale = max(1, displayScale)
        return lineBox(wide: wide, typeSize: typeSize) - face + (face * scale).rounded(.up) / scale
    }

    /// Builds a real variable-axis `UIFont` for Inter (`wght` + `opsz`) or the
    /// static Plus Jakarta Sans display face, scaled for Dynamic Type. Driving
    /// `kCTFontVariationAttribute` directly ensures SwiftUI never drops custom
    /// variable weights back to Regular 400 on iOS. Built once per key: the
    /// key holds the Dynamic Type size and Bold Text, so a change to either
    /// builds the new font.
    static func uiFont(
        face: Face,
        size: CGFloat,
        weight: Font.Weight,
        textStyle: Font.TextStyle?,
        typeSize: DynamicTypeSize,
        legibility: LegibilityWeight?
    ) -> UIFont {
        let key = FontKey(face: face, size: size, weight: weight, textStyle: textStyle, typeSize: typeSize, legibility: legibility)
        if let cached = fonts.withLock({ $0[key] }) { return cached }
        let font = makeUIFont(face: face, size: size, weight: weight, textStyle: textStyle, typeSize: typeSize, legibility: legibility)
        fonts.withLock { $0[key] = font }
        return font
    }

    private struct FontKey: Hashable {
        let face: Face
        let size: CGFloat
        let weight: Font.Weight
        let textStyle: Font.TextStyle?
        let typeSize: DynamicTypeSize
        let legibility: LegibilityWeight?
    }

    private static let fonts = Mutex<[FontKey: UIFont]>([:])

    private static func makeUIFont(
        face: Face,
        size: CGFloat,
        weight: Font.Weight,
        textStyle: Font.TextStyle?,
        typeSize: DynamicTypeSize,
        legibility: LegibilityWeight?
    ) -> UIFont {
        let scaledSize: CGFloat = if let textStyle {
            UIFontMetrics(forTextStyle: textStyle.uiKit).scaledValue(
                for: size,
                compatibleWith: UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
            )
        } else {
            size
        }

        guard face == .inter else {
            return UIFont(name: face.name, size: scaledSize)
                ?? UIFont.systemFont(ofSize: scaledSize, weight: .heavy)
        }

        let resolved = legibility == .bold ? weight.legible : weight
        let wght = resolved.interAxisValue
        let opsz = min(32, max(14, Double(scaledSize)))
        let variations: [NSNumber: NSNumber] = [
            NSNumber(value: Self.wghtAxisTag): NSNumber(value: wght),
            NSNumber(value: Self.opszAxisTag): NSNumber(value: opsz),
        ]
        let base = UIFontDescriptor(name: "Inter-Regular", size: scaledSize)
        let descriptor = base.addingAttributes([
            UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String): variations,
        ])
        let font = UIFont(descriptor: descriptor, size: scaledSize)
        if font.familyName == "Inter" {
            return font
        }
        return UIFont.systemFont(ofSize: scaledSize, weight: resolved.uiKit)
    }

    /// Four-character OpenType variation axis tags (`'wght'`, `'opsz'`).
    private static let wghtAxisTag: UInt32 = 0x7767_6874
    private static let opszAxisTag: UInt32 = 0x6F70_737A
}

private struct KitText: ViewModifier {
    let token: KitFont
    let weight: Font.Weight?
    let size: CGFloat?
    let lineHeight: CGFloat?
    let tracking: CGFloat?
    /// Every line the face's own height, whatever script it holds: a CJK or
    /// other fallback face would otherwise open its lines taller than the
    /// token's (the web's CSS line box doesn't grow), and a ghost of Latin
    /// letters would stand shorter than its answer.
    var evenLines = false

    @Environment(\.kitWide) private var wide
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.dynamicTypeSize) private var typeSize

    func body(content: Content) -> some View {
        let style = Style.resolve(
            Style.Key(
                token: token,
                wide: wide,
                weight: weight,
                size: size,
                lineHeight: lineHeight,
                tracking: tracking,
                typeSize: typeSize,
                legibility: legibility
            )
        )
        content
            .font(style.font)
            .tracking(style.tracking)
            .lineHeight(evenLines ? .exact(points: style.faceLineHeight) : nil)
            .lineSpacing(max(0, style.leading))
            .padding(.vertical, style.leading / 2)
    }

    /// One token's font and line box at one width, text size and Bold Text,
    /// worked out once: `body` runs on every redraw of every text.
    private struct Style: Sendable {
        struct Key: Hashable {
            let token: KitFont
            let wide: Bool
            let weight: Font.Weight?
            let size: CGFloat?
            let lineHeight: CGFloat?
            let tracking: CGFloat?
            let typeSize: DynamicTypeSize
            let legibility: LegibilityWeight?
        }

        let font: Font
        let tracking: CGFloat
        let leading: CGFloat
        /// The face's own line, before the leading.
        let faceLineHeight: CGFloat

        private static let cache = Mutex<[Key: Style]>([:])

        static func resolve(_ key: Key) -> Style {
            if let cached = cache.withLock({ $0[key] }) { return cached }
            let style = make(key)
            cache.withLock { $0[key] = style }
            return style
        }

        private static func make(_ key: Key) -> Style {
            let spec = key.token.spec(wide: key.wide)
            let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(key.typeSize))
            let metrics = UIFontMetrics(forTextStyle: spec.textStyle.uiKit)
            let size = key.size ?? spec.size
            let resolvedFont = KitFont.uiFont(
                face: spec.face,
                size: size,
                weight: key.weight ?? spec.weight,
                textStyle: spec.textStyle,
                typeSize: key.typeSize,
                legibility: key.legibility
            )
            // The web's line box (CSS line-height): the leading is split above
            // and below every line, so one line of `body` is 28 tall as on the
            // boards, not the face's own 19; between lines it's line spacing.
            // Jakarta's display face is taller than its 48 line: as in CSS, the
            // box is the line height and the glyphs overhang it (a negative
            // half-leading; line spacing can't go below 0).
            let targetLineHeight = key.token.lineBox(wide: key.wide, lineHeight: key.lineHeight, typeSize: key.typeSize)
            return Style(
                font: Font(resolvedFont),
                tracking: (key.tracking ?? spec.tracking) * metrics.scaledValue(for: size, compatibleWith: traits),
                leading: targetLineHeight - resolvedFont.lineHeight,
                faceLineHeight: resolvedFont.lineHeight
            )
        }
    }
}

extension Font.TextStyle {
    var uiKit: UIFont.TextStyle {
        switch self {
        case .largeTitle: .largeTitle
        case .title: .title1
        case .title2: .title2
        case .title3: .title3
        case .headline: .headline
        case .subheadline: .subheadline
        case .callout: .callout
        case .footnote: .footnote
        case .caption: .caption1
        case .caption2: .caption2
        default: .body
        }
    }
}

private extension Font.Weight {
    var interAxisValue: Double {
        switch self {
        case .ultraLight: 200
        case .thin: 250
        case .light: 300
        case .regular: 400
        case .medium: 500
        case .semibold: 600
        case .bold: 700
        case .heavy: 800
        case .black: 900
        default: 400
        }
    }

    var uiKit: UIFont.Weight {
        switch self {
        case .ultraLight: .ultraLight
        case .thin: .thin
        case .light: .light
        case .regular: .regular
        case .medium: .medium
        case .semibold: .semibold
        case .bold: .bold
        case .heavy: .heavy
        case .black: .black
        default: .regular
        }
    }
}
