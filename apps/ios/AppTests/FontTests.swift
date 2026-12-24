import CoreText
import SwiftUI
import Testing
import UIKit

/// The type spike: the bundled Inter is variable on two axes (opsz 14–32,
/// wght 100–900). `Font.custom` must follow the point size on the optical
/// axis by itself, as the web's Inter does, and `.weight()` must drive the
/// weight axis: otherwise the kit falls back to building fonts from a
/// descriptor with the axes set (TOKENS.md, build-plan notes).
@MainActor
struct FontTests {
    private static let sample = "Continue watching"
    private static let opsz = 0x6F70_737A // 'opsz'
    private static let wght = 0x7767_6874 // 'wght'

    @Test func bothFacesAreBundledAndRegistered() {
        #expect(UIFont(name: "Inter", size: 16) != nil || UIFont.fontNames(forFamilyName: "Inter").isEmpty == false)
        #expect(UIFont(name: "PlusJakartaSans-ExtraBold", size: 40) != nil)
    }

    @Test func interHasTheOpticalSizeAndWeightAxes() throws {
        let font = CTFontCreateWithName("Inter" as CFString, 16, nil)
        let axes = try #require(CTFontCopyVariationAxes(font) as? [[String: Any]])
        let tags = axes.compactMap { $0[kCTFontVariationAxisIdentifierKey as String] as? Int }
        #expect(tags.contains(Self.opsz))
        #expect(tags.contains(Self.wght))
    }

    @Test(arguments: [CGFloat(13), 32])
    func fontCustomFollowsThePointSizeOnTheOpticalAxis(_ size: CGFloat) throws {
        let auto = try render(Font.custom("Inter", size: size))
        // The axis runs 14–32: 13 pt sits at its floor, as on the web.
        let matching = try render(explicit(size: size, opsz: min(max(size, 14), 32), wght: 400))
        #expect(auto == matching)
    }

    @Test func theOpticalAxisChangesTheDrawingAt32() throws {
        // Without this the test above would pass for a font with no axis.
        let display = try render(explicit(size: 32, opsz: 32, wght: 400))
        let text = try render(explicit(size: 32, opsz: 14, wght: 400))
        #expect(display != text)
    }

    @Test(arguments: [(Font.Weight.medium, CGFloat(500)), (.semibold, 600), (.bold, 700)])
    func weightsResolveOnTheWeightAxis(_ weight: Font.Weight, _ axis: CGFloat) throws {
        let custom = try render(Font.custom("Inter", size: 16).weight(weight))
        let explicit = try render(explicit(size: 16, opsz: 16, wght: axis))
        let regular = try render(Font.custom("Inter", size: 16))
        #expect(custom == explicit)
        #expect(custom != regular)
    }

    // MARK: Helpers

    private func explicit(size: CGFloat, opsz: CGFloat, wght: CGFloat) -> Font {
        let descriptor = UIFontDescriptor(fontAttributes: [
            .family: "Inter",
            UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String): [Self.opsz: opsz, Self.wght: wght],
        ])
        return Font(UIFont(descriptor: descriptor, size: size))
    }

    /// The sample drawn in `font`, as raw pixels.
    private func render(_ font: Font) throws -> Data {
        let renderer = ImageRenderer(content: Text(verbatim: Self.sample).font(font).foregroundStyle(.black).padding(4).background(.white))
        renderer.scale = 3
        let image = try #require(renderer.cgImage)
        let data = try #require(image.dataProvider?.data as Data?)
        return Data("\(image.width)x\(image.height)".utf8) + data
    }
}
