import UIKit

extension SnapshotWindow {
    /// Where Search's white card is drawn in a window's image: the box of
    /// the rows with a run of near-white pixels.
    static func whiteCardBounds(in image: UIImage) -> CGRect? {
        guard let cg = image.cgImage else { return nil }
        let width = cg.width
        let height = cg.height
        let bytesPerRow = width * 4
        var rgba = [UInt8](repeating: 0, count: height * bytesPerRow)
        guard let context = CGContext(
            data: &rgba,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else { return nil }
        context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))

        var minX = Int.max
        var maxX = Int.min
        var minY = Int.max
        var maxY = Int.min

        for y in 0..<height {
            var rowCount = 0
            var rowMinX = Int.max
            var rowMaxX = Int.min
            for x in stride(from: 0, to: width, by: 2) {
                let offset = y * bytesPerRow + x * 4
                if rgba[offset] >= 245 && rgba[offset + 1] >= 245 && rgba[offset + 2] >= 245 {
                    rowCount += 1
                    rowMinX = min(rowMinX, x)
                    rowMaxX = max(rowMaxX, x)
                }
            }
            if rowCount >= 10 {
                minY = min(minY, y)
                maxY = max(maxY, y)
                minX = min(minX, rowMinX)
                maxX = max(maxX, rowMaxX)
            }
        }

        guard minX < maxX, minY < maxY else { return nil }
        return CGRect(
            x: CGFloat(minX) / image.scale,
            y: CGFloat(minY) / image.scale,
            width: CGFloat(maxX - minX) / image.scale,
            height: CGFloat(maxY - minY) / image.scale
        )
    }
}
