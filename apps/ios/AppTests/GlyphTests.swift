@testable import tvseries
import Testing
import UIKit

/// The generated glyphs (Glyph.swift, from the web's icon set) are in the
/// built catalog as square template images, in both weights: a name that
/// doesn't resolve would draw nothing in the bar.
@MainActor
struct GlyphTests {
    @Test(arguments: Glyph.allCases, [false, true])
    func eachGlyphIsATemplateImage(_ glyph: Glyph, bold: Bool) throws {
        let image = try #require(UIImage(named: glyph.assetName(bold: bold)))
        #expect(image.renderingMode == .alwaysTemplate)
        #expect(image.size.width == image.size.height)
    }
}
