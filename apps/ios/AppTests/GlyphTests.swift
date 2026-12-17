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

    /// A brand mark keeps its own colours and draws something: its
    /// drawing's viewBox starts off the origin (`PlexLogo`'s does)
    @Test(arguments: BrandMark.allCases)
    func eachBrandMarkIsAnOriginalImageThatDraws(_ mark: BrandMark) throws {
        let image = try #require(UIImage(named: mark.assetName))
        #expect(image.renderingMode != .alwaysTemplate)
        #expect(image.size.width == image.size.height)
        let drawn = UIGraphicsImageRenderer(size: image.size).image { _ in image.draw(at: .zero) }
        let data = try #require(drawn.cgImage?.dataProvider?.data as Data?)
        #expect(data.contains { $0 > 0 }, "\(mark) draws nothing")
    }
}
