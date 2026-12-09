import Artwork
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// What the old-against-new snapshot pairs share (`GlassBakeSnapshotTests`,
/// `HeroShadeSnapshotTests`, `TileGlassSnapshotTests`): a fixed picture in
/// the image cache, the pixel diff, and the shots and logs they write when
/// `SNAPSHOT_DIR` is set.
@MainActor
enum PairShots {
    nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
    static let artURL = "https://snapshot.invalid/glass-art.png"
    static let color = "#2a4d6e"
    /// A second slide's colour, far from `color`, for the Spotlight's mix.
    static let otherColor = "#b8572a"

    static var displayScale: CGFloat {
        UITraitCollection.current.displayScale
    }

    /// A picture no blur can hide: hue bands, hard white and black stripes
    /// and rings, 1920 × 1080, seeded as `artURL`'s decode for each slot.
    static func seed(_ slots: [DecodeSlot] = [.card, .hero, .ambient]) {
        guard let data = picturePNG, let url = URL(string: artURL) else { return }
        for slot in slots {
            ArtworkCache.seed(data, as: url, slot: slot, displayScale: displayScale)
        }
    }

    static var picturePNG: Data? {
        picture.pngData()
    }

    private static let picture: UIImage = {
        let size = CGSize(width: 1920, height: 1080)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        return UIGraphicsImageRenderer(size: size, format: format).image { context in
            let bands = 12
            for band in 0..<bands {
                UIColor(hue: CGFloat(band) / CGFloat(bands), saturation: 0.85, brightness: 0.9, alpha: 1).setFill()
                context.fill(CGRect(x: CGFloat(band) * size.width / CGFloat(bands), y: 0, width: size.width / CGFloat(bands) + 1, height: size.height))
            }
            for stripe in stride(from: 0, to: size.height, by: 60) {
                UIColor.white.setFill()
                context.fill(CGRect(x: 0, y: stripe, width: size.width, height: 12))
                UIColor.black.setFill()
                context.fill(CGRect(x: 0, y: stripe + 30, width: size.width, height: 12))
            }
            UIColor.white.setStroke()
            for ring in 1...6 {
                let path = UIBezierPath(ovalIn: CGRect(x: 1300, y: 200, width: 0, height: 0).insetBy(dx: CGFloat(-ring * 50), dy: CGFloat(-ring * 50)))
                path.lineWidth = 16
                path.stroke()
            }
        }
    }()

    /// Shows `root` in a window of `pose` on black, waits for it to settle
    /// and draws it.
    static func shoot(_ root: some View, in pose: SnapshotWindow.Pose, settle: Duration = .milliseconds(600)) async throws -> CGImage {
        let framed = root
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.black)
        let window = try SnapshotWindow.show(framed, in: pose)
        defer { window.isHidden = true }
        try await Task.sleep(for: settle)
        return try #require(SnapshotWindow.draw(window).cgImage)
    }

    static func write(_ image: CGImage, _ name: String) throws {
        guard let folder else { return }
        let url = URL(filePath: folder).appending(path: "\(name).png")
        try UIImage(cgImage: image).pngData()?.write(to: url)
    }

    static func log(_ line: String, file: String) {
        print("\(file) \(line)")
        guard let folder else { return }
        let url = URL(filePath: folder).appending(path: "logs/\(file).txt")
        try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let text = Data("\(line)\n".utf8)
        if let handle = try? FileHandle(forWritingTo: url) {
            handle.seekToEndOfFile()
            handle.write(text)
            try? handle.close()
        } else {
            try? text.write(to: url)
        }
    }
}

/// How far two window shots differ inside some rects, in 8-bit levels.
struct PixelDiff: CustomStringConvertible {
    let mean: Double
    let p999: Int
    let max: Int

    /// What a pair may differ by: the mean over every channel, and the
    /// 99.9th percentile of each pixel's largest channel difference.
    struct Limit {
        let mean: Double
        let p999: Int
    }

    init(_ a: CGImage, _ b: CGImage, in rects: [CGRect]) throws {
        let scale = UITraitCollection.current.displayScale
        let left = try Self.pixels(a)
        let right = try Self.pixels(b)
        var total = 0
        var count = 0
        var histogram = [Int](repeating: 0, count: 256)
        for rect in rects {
            let box = CGRect(x: rect.minX * scale, y: rect.minY * scale, width: rect.width * scale, height: rect.height * scale).integral
            for y in Swift.max(0, Int(box.minY))..<Swift.min(a.height, Int(box.maxY)) {
                for x in Swift.max(0, Int(box.minX))..<Swift.min(a.width, Int(box.maxX)) {
                    let at = (y * a.width + x) * 4
                    var worst = 0
                    for channel in 0..<3 {
                        let delta = abs(Int(left[at + channel]) - Int(right[at + channel]))
                        total += delta
                        worst = Swift.max(worst, delta)
                    }
                    histogram[worst] += 1
                    count += 1
                }
            }
        }
        mean = count > 0 ? Double(total) / Double(count * 3) : 0
        var seen = 0
        var percentile = 255
        for (level, n) in histogram.enumerated() {
            seen += n
            if Double(seen) >= Double(count) * 0.999 {
                percentile = level
                break
            }
        }
        p999 = percentile
        max = histogram.lastIndex { $0 > 0 } ?? 0
    }

    func within(_ limit: Limit) -> Bool {
        mean <= limit.mean && p999 <= limit.p999
    }

    var description: String {
        "mean \(String(format: "%.2f", mean)) p99.9 \(p999) max \(max)"
    }

    static func pixels(_ image: CGImage) throws -> [UInt8] {
        var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
        let context = try #require(CGContext(
            data: &bytes,
            width: image.width,
            height: image.height,
            bitsPerComponent: 8,
            bytesPerRow: image.width * 4,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return bytes
    }
}
