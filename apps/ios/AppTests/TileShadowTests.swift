import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The baked tile shadow draws what the two stacked live shadows drew under
/// an opaque tile, at each pose's poster size.
@MainActor
struct TileShadowTests {
    private static let scale: CGFloat = 3
    private static let color = Color.black.opacity(0.1)

    @Test(arguments: [Pose.closed, .tall, .wide])
    func theBakedShadowDrawsWhatTheTwoLiveShadowsDrew(_ pose: Pose) throws {
        let radius = pose.posterRadius
        let size = CGSize(width: pose.posterWidth, height: pose.posterWidth * 3 / 2)
        let live = try Self.pixels(Self.tile(size, radius)
            .shadow(color: Self.color, radius: 7.5, y: 10)
            .shadow(color: Self.color, radius: 3, y: 4), around: size)
        let baked = try Self.pixels(Self.tile(size, radius)
            .tileShadow(size: size, radius: radius, shows: true), around: size)
        #expect(live.count == baked.count)
        let differences = zip(live, baked).map { abs(Int($0) - Int($1)) }
        // The bake composites the two faint shadows in 8 bits, which lands up
        // to two levels darker on about 150 of 1.7M channels along the tile's
        // sides (mean 0.05, measured 9 Dec): not visible. A 16-bit bake
        // matches within one level but doubles each baked image, and the
        // shadow is there for scroll speed, so 8 bits it stays.
        #expect(differences.max() ?? 0 <= 2)
        #expect(Double(differences.reduce(0, +)) / Double(differences.count) < 0.1)
        // And the shadow is there: the canvas isn't the plain ground.
        #expect(Set(baked).count > 3)
    }

    @Test func aTileWithoutArtDrawsNoShadow() throws {
        let size = CGSize(width: 140, height: 210)
        let none = try Self.pixels(Color.clear.frame(width: size.width, height: size.height), around: size)
        let hidden = try Self.pixels(Color.clear.frame(width: size.width, height: size.height)
            .tileShadow(size: size, radius: 10, shows: false), around: size)
        #expect(none == hidden)
    }

    private static func tile(_ size: CGSize, _ radius: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: radius)
            .fill(.white)
            .frame(width: size.width, height: size.height)
    }

    /// `view` centred on a mid-grey canvas with room for the shadow, as RGBA bytes.
    private static func pixels(_ view: some View, around size: CGSize) throws -> [UInt8] {
        let canvas = CGSize(width: size.width + 2 * TileShadow.reach, height: size.height + 2 * TileShadow.reach)
        let renderer = ImageRenderer(content: ZStack {
            Color(white: 0.5)
            view
        }
        .frame(width: canvas.width, height: canvas.height)
        .environment(\.displayScale, scale))
        renderer.scale = scale
        let image = try #require(renderer.cgImage)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
        let drawn = bytes.withUnsafeMutableBytes { buffer -> Bool in
            guard let context = CGContext(
                data: buffer.baseAddress,
                width: image.width,
                height: image.height,
                bitsPerComponent: 8,
                bytesPerRow: image.width * 4,
                space: space,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
            context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
            return true
        }
        try #require(drawn)
        return bytes
    }
}
