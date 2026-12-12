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

    /// Pixels carrying a hue (channels more than 16 levels apart), with the
    /// box they span: a ghost has none (DESIGN.md, Loading). The ground
    /// itself is 9 apart; a redacted IMDb star drew 20 to 25, which the
    /// old 24 missed in two poses of three.
    static func hued(in image: UIImage) throws -> (count: Int, box: CGRect) {
        let cg = try #require(image.cgImage)
        let width = cg.width, height = cg.height
        var bytes = [UInt8](repeating: 0, count: width * height * 4)
        let context = try #require(CGContext(
            data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
        var count = 0
        var minX = width, minY = height, maxX = -1, maxY = -1
        for index in stride(from: 0, to: bytes.count, by: 4) {
            let r = Int(bytes[index]), g = Int(bytes[index + 1]), b = Int(bytes[index + 2])
            guard max(r, g, b) - min(r, g, b) > 16 else { continue }
            count += 1
            let x = (index / 4) % width, y = (index / 4) / width
            minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
        }
        let scale = image.scale
        let box = count == 0 ? .zero : CGRect(x: CGFloat(minX) / scale, y: CGFloat(minY) / scale, width: CGFloat(maxX - minX + 1) / scale, height: CGFloat(maxY - minY + 1) / scale)
        return (count, box)
    }
}
