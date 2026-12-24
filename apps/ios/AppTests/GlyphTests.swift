@testable import tvseries
import Testing
import UIKit

/// The generated glyphs (Glyph.swift, from the web's icon set) all draw: a
/// symbol iOS doesn't know, or an image that isn't in the built catalog,
/// would leave its place empty.
@MainActor
struct GlyphTests {
    /// The web's own drawings are square template images in both weights:
    /// the glyphs without a symbol, and the tab bar's.
    @Test(arguments: Glyph.allCases, [false, true])
    func eachGlyphDraws(_ glyph: Glyph, bold: Bool) throws {
        if let symbol = glyph.symbol {
            #expect(UIImage(systemName: symbol) != nil)
            guard AppTab.allCases.contains(where: { $0.glyph == glyph }) else { return }
        }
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
