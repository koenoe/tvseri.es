import CoreText
import SwiftUI
import Testing
import UIKit
@testable import tvseries

@MainActor
struct KitFontTests {
    @Test
    func interDrivesVariableWeightAxis() {
        let regular = KitFont.uiFont(face: .inter, size: 14, weight: .regular, textStyle: .subheadline, typeSize: .large, legibility: nil)
        let medium = KitFont.uiFont(face: .inter, size: 14, weight: .medium, textStyle: .subheadline, typeSize: .large, legibility: nil)
        let semibold = KitFont.uiFont(face: .inter, size: 14, weight: .semibold, textStyle: .subheadline, typeSize: .large, legibility: nil)

        #expect(regular.familyName == "Inter")
        #expect(abs(regular.pointSize - 14) < 0.5)
        // CoreText omits default variation coordinates (400 is Inter's default wght).
        #expect((weightValue(of: regular) ?? 400) == 400)
        #expect(weightValue(of: medium) == 500)
        #expect(weightValue(of: semibold) == 600)
    }

    @Test
    func boldTextStepsInterWeightUp() {
        let boldTextMedium = KitFont.uiFont(face: .inter, size: 14, weight: .medium, textStyle: .subheadline, typeSize: .large, legibility: .bold)
        let boldTextSemibold = KitFont.uiFont(face: .inter, size: 14, weight: .semibold, textStyle: .subheadline, typeSize: .large, legibility: .bold)

        #expect(weightValue(of: boldTextMedium) == 600)
        #expect(weightValue(of: boldTextSemibold) == 700)
    }

    /// Fonts are built once per key: a change of text size or Bold Text must
    /// still give the new font, never the one cached before it.
    @Test
    func theCacheFollowsTextSizeAndBoldText() {
        let font = { (typeSize: DynamicTypeSize, legibility: LegibilityWeight?) in
            KitFont.uiFont(face: .inter, size: 14, weight: .regular, textStyle: .subheadline, typeSize: typeSize, legibility: legibility)
        }
        let large = font(.large, nil)

        #expect(font(.large, nil) === large)
        #expect(font(.xxxLarge, nil).pointSize > large.pointSize)
        #expect(weightValue(of: font(.large, .bold)) == 600)
        #expect((weightValue(of: font(.large, nil)) ?? 400) == 400)
    }

    @Test
    func glyphIconFitsToDrawnBoxEvenWithTextStyle() {
        let icon = UIHostingController(
            rootView: GlyphIcon(glyph: .shuffle16, textStyle: .title2)
                .environment(\.dynamicTypeSize, .large)
        )
        let size = icon.sizeThatFits(in: CGSize(width: 100, height: 100))
        let expected = Glyph.shuffle16.drawn(at: Glyph.shuffle16.pointSize)

        #expect(abs(size.width - expected.width) < 0.5, "width \(size.width) != \(expected.width)")
        #expect(abs(size.height - expected.height) < 0.5, "height \(size.height) != \(expected.height)")
    }

    private func weightValue(of font: UIFont) -> Double? {
        let variations = CTFontCopyVariation(font as CTFont) as? [NSNumber: NSNumber]
        return variations?[NSNumber(value: 0x7767_6874 as UInt32)]?.doubleValue
    }
}
