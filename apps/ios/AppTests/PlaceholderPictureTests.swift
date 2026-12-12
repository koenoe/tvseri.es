import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// A skeleton's poster is a flat frame: under `.placeholder` redaction a
/// missing picture draws the loading frame's 5% white, never the
/// stand-in's gradient, dashed outline and title, which drew a busy card
/// in every ghost tile (9 Dec, This week's skeleton).
@MainActor
struct PlaceholderPictureTests {
    @Test func aSkeletonPosterIsFlat() throws {
        let redacted = try Self.interiorColours(Picture("", .poster, title: "The Bear").redacted(reason: .placeholder))
        #expect(redacted.count == 1, "A skeleton poster drew \(redacted.count) colours")
        // The check can fail: the same poster outside a skeleton is the
        // stand-in, with its gradient and title.
        let standIn = try Self.interiorColours(Picture("", .poster, title: "The Bear"))
        #expect(standIn.count > 1)
    }

    /// A ghost poster on a lane's drop shadow is the one ghost: `Ghost`'s
    /// white/5 in the poster's shape, with no black plate behind it and no
    /// shadow around it (11 Dec: a black hole among the profile's ghosts).
    @Test func aSkeletonPosterHasNoPlateOrShadow() throws {
        let poster = Picture("", .poster, radius: 8, title: "The Bear")
            .frame(width: 72, height: 108)
            .posterDropShadow(cornerRadius: 8, opacity: 0.65, radius: 10, y: 4)
        let ghost = Ghost(shape: RoundedRectangle(cornerRadius: 8))
            .frame(width: 72, height: 108)
        let redacted = try RenderedPixels.of(poster.redacted(reason: .placeholder))
        let expected = try RenderedPixels.of(ghost)
        #expect(RenderedPixels.largestDifference(redacted, expected) <= 3, "A skeleton poster isn't the ghost")
        // The check can fail: the real poster keeps its plate and shadow.
        let real = try RenderedPixels.of(poster)
        #expect(RenderedPixels.largestDifference(real, expected) > 40)
    }

    /// The distinct colours inside the poster, 4 pt in from its 1 pt rim.
    private static func interiorColours(_ view: some View) throws -> Set<UInt32> {
        let renderer = ImageRenderer(content: view.frame(width: 120, height: 180).background(Color.black))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        let width = image.width
        let height = image.height
        var pixels = [UInt32](repeating: 0, count: width * height)
        let context = try #require(CGContext(
            data: &pixels,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: width * 4,
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        var colours = Set<UInt32>()
        for y in 4..<(height - 4) {
            for x in 4..<(width - 4) {
                colours.insert(pixels[y * width + x])
            }
        }
        return colours
    }
}
