import SwiftUI
import Testing
import UIKit

/// A view drawn at 1× on a mid-grey ground with 40 pt around it (room for a
/// shadow), as RGBA bytes, to compare two drawings pixel for pixel.
@MainActor
enum RenderedPixels {
    static func of(_ view: some View) throws -> [UInt8] {
        let renderer = ImageRenderer(content: view.padding(40).background(Color(white: 0.3)))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
        let context = try #require(CGContext(
            data: &bytes,
            width: image.width,
            height: image.height,
            bitsPerComponent: 8,
            bytesPerRow: image.width * 4,
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return bytes
    }

    /// The largest channel difference, in 8-bit levels; `.max` when the
    /// drawings differ in size.
    static func largestDifference(_ a: [UInt8], _ b: [UInt8]) -> Int {
        guard a.count == b.count else { return .max }
        return zip(a, b).map { abs(Int($0) - Int($1)) }.max() ?? 0
    }
}
