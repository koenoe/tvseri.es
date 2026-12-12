import CoreGraphics
import SwiftUI
import Testing
@testable import tvseries

/// The hero's signed-out track at device scale, as the web's
/// `ProgressTrack`: a 4 pt line whose aired fill is the line's own 4 pt, with
/// only the airing tick reaching 4 past it. On 3dba2203f the fill took the
/// 12 pt of the tick's ZStack: 36 lit rows at 3x around the 12 of the track
/// (series snapshots, run 47755924057), the "thick, blotchy" bar on the Duo.
@MainActor
struct ProgressTrackTests {
    private static let scale: CGFloat = 3
    /// The track's width and the room around it, in points.
    private static let width: CGFloat = 100
    private static let inset: CGFloat = 8

    @Test func theFillIsAsTallAsTheTrackAndEven() throws {
        let image = try render(ProgressTrack(aired: 50, airing: true))
        let fill = image.litRows(atPoint: Self.inset + 25, scale: Self.scale)
        #expect(fill.count == Int(ProgressTrack.height * Self.scale))
        // One shade from top to bottom: no track showing through its middle.
        #expect((fill.max() ?? 0) - (fill.min() ?? 0) <= 2)
        let track = image.litRows(atPoint: Self.inset + 75, scale: Self.scale)
        #expect(track.count == Int(ProgressTrack.height * Self.scale))
        // The aired fill is the brighter of the two.
        #expect((fill.min() ?? 0) > (track.max() ?? 0))
    }

    @Test func onlyTheTickReachesPastTheTrack() throws {
        let image = try render(ProgressTrack(aired: 50, airing: true))
        let tick = image.litRows(atPoint: Self.inset + 50, scale: Self.scale)
        #expect(tick.count == Int((ProgressTrack.height + ProgressTrack.tickReach * 2) * Self.scale))
    }

    @Test func noTickOnceEverythingAired() throws {
        let image = try render(ProgressTrack(aired: 100, airing: false))
        let end = image.litRows(atPoint: Self.inset + 90, scale: Self.scale)
        #expect(end.count == Int(ProgressTrack.height * Self.scale))
    }

    private func render(_ track: ProgressTrack) throws -> Pixels {
        let content = track
            .frame(width: Self.width)
            .padding(Self.inset)
            .background(.black)
            .environment(\.displayScale, Self.scale)
        let renderer = ImageRenderer(content: content)
        renderer.scale = Self.scale
        return try Pixels(try #require(renderer.cgImage))
    }
}

/// An image's grey levels, to count what a column lights.
private struct Pixels {
    let width: Int
    let height: Int
    private let bytes: [UInt8]

    init(_ image: CGImage) throws {
        let width = image.width
        let height = image.height
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
            guard let context = CGContext(
                data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        try #require(drawn)
        self.width = width
        self.height = height
        bytes = pixels
    }

    /// The red level of every lit pixel (above the black ground) in the
    /// column at `x` points, top to bottom.
    func litRows(atPoint x: CGFloat, scale: CGFloat) -> [Int] {
        let column = min(width - 1, Int(x * scale) + 1)
        return (0..<height).compactMap { row in
            let level = Int(bytes[(row * width + column) * 4])
            return level > 8 ? level : nil
        }
    }
}
