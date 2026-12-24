import Testing
import UIKit

/// A drawing's RGBA bytes, read once, to count, box or compare what's in it.
struct Pixels {
    let width: Int
    let height: Int
    let scale: CGFloat
    /// Four a pixel, row by row.
    let bytes: [UInt8]

    /// In the device's RGB, or in `sRGB` where a tolerance was measured in it.
    init(_ image: CGImage, scale: CGFloat = 1, sRGB: Bool = false) throws {
        let (width, height) = (image.width, image.height)
        let space = try #require(sRGB ? CGColorSpace(name: CGColorSpace.sRGB) : CGColorSpaceCreateDeviceRGB())
        var bytes = [UInt8](repeating: 0, count: width * height * 4)
        let drawn = bytes.withUnsafeMutableBytes { buffer in
            guard let context = CGContext(
                data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        try #require(drawn)
        self.width = width
        self.height = height
        self.scale = scale
        self.bytes = bytes
    }

    init(_ image: UIImage, sRGB: Bool = false) throws {
        try self.init(#require(image.cgImage), scale: image.scale, sRGB: sRGB)
    }

    subscript(x: Int, y: Int) -> (r: Int, g: Int, b: Int) {
        let at = (y * width + x) * 4
        return (Int(bytes[at]), Int(bytes[at + 1]), Int(bytes[at + 2]))
    }

    /// The pixels that match, and the box (in points) that holds them.
    func matching(_ match: (_ r: Int, _ g: Int, _ b: Int) -> Bool) -> (count: Int, box: CGRect?) {
        var count = 0
        var minX = width, minY = height, maxX = -1, maxY = -1
        // The raw buffer: a full window is millions of pixels, unoptimised.
        bytes.withUnsafeBufferPointer { bytes in
            for y in 0..<height {
                for x in 0..<width {
                    let at = (y * width + x) * 4
                    guard match(Int(bytes[at]), Int(bytes[at + 1]), Int(bytes[at + 2])) else { continue }
                    count += 1
                    minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
                }
            }
        }
        guard count > 0 else { return (0, nil) }
        return (count, CGRect(
            x: CGFloat(minX) / scale, y: CGFloat(minY) / scale,
            width: CGFloat(maxX - minX + 1) / scale, height: CGFloat(maxY - minY + 1) / scale
        ))
    }
}
