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

private struct KitText: ViewModifier {
    let token: KitFont
    let weight: Font.Weight?
    let lineHeight: CGFloat?

    @Environment(\.kitWide) private var wide
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.dynamicTypeSize) private var typeSize

    func body(content: Content) -> some View {
        let spec = token.spec(wide: wide)
        let scale = UIFontMetrics(forTextStyle: spec.textStyle.uiKit)
            .scaledValue(for: 1, compatibleWith: UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize)))
        // The web's line box (CSS line-height): the leading is split above
        // and below every line, so one line of `body` is 28 tall as on the
        // boards, not the face's own 19; between lines it's line spacing.
        // Jakarta's display face is taller than its 48 line: as in CSS, the
        // box is the line height and the glyphs overhang it (a negative
        // half-leading; line spacing can't go below 0).
        let leading = ((lineHeight ?? spec.lineHeight) - naturalLineHeight(spec)) * scale
        content
            .font(font(spec))
            .tracking(spec.tracking * spec.size * scale)
            .lineSpacing(max(0, leading))
            .padding(.vertical, leading / 2)
    }

    private func font(_ spec: KitFont.Spec) -> Font {
        let base = Font.custom(spec.face.name, size: spec.size, relativeTo: spec.textStyle)
        // The display face is one static weight; Inter's weight drives its
        // variable wght axis.
        guard spec.face == .inter else { return base }
        let weight = weight ?? spec.weight
        return base.weight(legibility == .bold ? weight.legible : weight)
    }

    /// The face's own line height at the token's size; the gap to the web's
    /// line height is the leading (half above, half below, the rest between
    /// lines).
    private func naturalLineHeight(_ spec: KitFont.Spec) -> CGFloat {
        UIFont(name: spec.face.name, size: spec.size)?.lineHeight ?? spec.size * 1.21
    }
}

private extension Font.TextStyle {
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
