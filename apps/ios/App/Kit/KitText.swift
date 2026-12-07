import CoreText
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
    /// (`text-caption/none`, `leading-5`), scaling with it.
    func kitFont(_ token: KitFont, weight: Font.Weight? = nil, lineHeight: CGFloat? = nil) -> some View {
        modifier(KitText(token: token, weight: weight, lineHeight: lineHeight))
    }
}

extension KitFont {
    /// Builds a real variable-axis `UIFont` for Inter (`wght` + `opsz`) or the
    /// static Plus Jakarta Sans display face, scaled for Dynamic Type. Driving
    /// `kCTFontVariationAttribute` directly ensures SwiftUI never drops custom
    /// variable weights back to Regular 400 on iOS.
    static func uiFont(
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
    let lineHeight: CGFloat?

    @Environment(\.kitWide) private var wide
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.dynamicTypeSize) private var typeSize

    func body(content: Content) -> some View {
        let spec = token.spec(wide: wide)
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let metrics = UIFontMetrics(forTextStyle: spec.textStyle.uiKit)
        let resolvedFont = KitFont.uiFont(
            face: spec.face,
            size: spec.size,
            weight: weight ?? spec.weight,
            textStyle: spec.textStyle,
            typeSize: typeSize,
            legibility: legibility
        )
        // The web's line box (CSS line-height): the leading is split above
        // and below every line, so one line of `body` is 28 tall as on the
        // boards, not the face's own 19; between lines it's line spacing.
        // Jakarta's display face is taller than its 48 line: as in CSS, the
        // box is the line height and the glyphs overhang it (a negative
        // half-leading; line spacing can't go below 0).
        let targetLineHeight = metrics.scaledValue(for: lineHeight ?? spec.lineHeight, compatibleWith: traits)
        let tracking = spec.tracking * metrics.scaledValue(for: spec.size, compatibleWith: traits)
        let leading = targetLineHeight - resolvedFont.lineHeight
        content
            .font(Font(resolvedFont))
            .tracking(tracking)
            .lineSpacing(max(0, leading))
            .padding(.vertical, leading / 2)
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
