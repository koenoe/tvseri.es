import SwiftUI

/// The web's type tokens (`--text-*` in globals.css), sized for the phone
/// column and, from 768 pt wide, the web's second column (TOKENS.md §1).
/// Every size scales with Dynamic Type through its `relativeTo` style.
enum KitFont {
    case display, title1, title2, title3, body, synopsis, bodySm, tileTitle, meta, caption, overline, numeral, numeralXL

    struct Spec {
        let face: Face
        let size: CGFloat
        let lineHeight: CGFloat
        let weight: Font.Weight
        let textStyle: Font.TextStyle
        /// In em, as the web sets it.
        let tracking: CGFloat
    }

    enum Face {
        case inter
        case jakarta

        /// The family name in the bundled files (`UIAppFonts`).
        var name: String {
            switch self {
            case .inter: "Inter"
            case .jakarta: "PlusJakartaSans-ExtraBold"
            }
        }
    }

    func spec(wide: Bool) -> Spec {
        switch self {
        case .display:
            Spec(face: .jakarta, size: wide ? 56 : 40, lineHeight: wide ? 64 : 48, weight: .heavy, textStyle: .largeTitle, tracking: -0.03)
        case .title1:
            Spec(face: .inter, size: wide ? 32 : 24, lineHeight: wide ? 40 : 32, weight: .semibold, textStyle: .title2, tracking: 0)
        case .title2:
            Spec(face: .inter, size: wide ? 24 : 20, lineHeight: wide ? 32 : 28, weight: .semibold, textStyle: .title3, tracking: 0)
        case .title3:
            Spec(face: .inter, size: 18, lineHeight: 24, weight: .semibold, textStyle: .headline, tracking: 0)
        case .body:
            Spec(face: .inter, size: 16, lineHeight: 28, weight: .regular, textStyle: .callout, tracking: 0)
        case .synopsis:
            // The hero's description, the web's `HERO_DESCRIPTION_TEXT`: body-sm
            // on a 22 line on phones, body (16 / 28) from 768.
            Spec(face: .inter, size: wide ? 16 : 14, lineHeight: wide ? 28 : 22, weight: .regular, textStyle: .callout, tracking: 0)
        case .bodySm:
            Spec(face: .inter, size: 14, lineHeight: 24, weight: .regular, textStyle: .subheadline, tracking: 0)
        case .tileTitle:
            Spec(face: .inter, size: 14, lineHeight: 20, weight: .semibold, textStyle: .subheadline, tracking: 0)
        case .meta:
            Spec(face: .inter, size: 13, lineHeight: 20, weight: .regular, textStyle: .footnote, tracking: 0)
        case .caption:
            Spec(face: .inter, size: 12, lineHeight: 20, weight: .regular, textStyle: .caption, tracking: 0)
        case .overline:
            Spec(face: .inter, size: 11, lineHeight: 20, weight: .semibold, textStyle: .caption2, tracking: 0.08)
        case .numeral:
            Spec(face: .inter, size: wide ? 32 : 24, lineHeight: wide ? 40 : 32, weight: .bold, textStyle: .title2, tracking: 0)
        case .numeralXL:
            Spec(face: .inter, size: wide ? 64 : 48, lineHeight: wide ? 76 : 60, weight: .bold, textStyle: .largeTitle, tracking: -0.01)
        }
    }
}

extension Font.Weight {
    /// Bold Text steps a custom face up one weight, as the system does for SF
    /// (TOKENS.md, open findings: 400→600, 500→600, 600→700, 700→800).
    var legible: Font.Weight {
        switch self {
        case .regular, .medium: .semibold
        case .semibold: .bold
        case .bold: .heavy
        default: self
        }
    }
}
