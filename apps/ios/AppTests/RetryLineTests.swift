import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The one failed state (owner, 9 Dec: "very bare, unlike web"): the
    /// web's failed block (`BlockError.tsx` `FailedBlock`, `FailedCard`): a
    /// warning, "{part} didn’t load.", "The rest of the page is fine." and
    /// Try again with its refresh glyph, centred on the #232a2b card with its
    /// white/8 rim, in every pose. `SNAPSHOT_DIR` keeps the PNGs.
    @MainActor
    struct RetryLineTests {
        @Test func theFailedStateIsTheWebsFailedCardInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let view = VStack(alignment: .leading, spacing: Spacing.s24) {
                    RetryLine(message: "Library didn’t load.") {}
                    RetryLine(message: "Up next didn’t load.") {}
                }
                .padding(Spacing.page)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))

                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(20)
                let image = SnapshotWindow.draw(window)
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    try image.pngData()?.write(to: URL(filePath: folder).appending(path: "failed-view-\(pose.name).png"))
                }
                // The card: #232a2b under both, two cards of the web's height.
                let card = try Self.pixels(in: image) { abs($0 - 0x23) <= 2 && abs($1 - 0x2a) <= 2 && abs($2 - 0x2b) <= 2 }
                let scale = image.scale * image.scale
                #expect(CGFloat(card) / scale > (pose.size.width - 2 * Spacing.page - 40) * 200, "\(pose.name): no failed card drawn (\(card) px)")
            }
        }

        private static func pixels(in image: UIImage, where match: (Int, Int, Int) -> Bool) throws -> Int {
            let cg = try #require(image.cgImage)
            let width = cg.width, height = cg.height
            var bytes = [UInt8](repeating: 0, count: width * height * 4)
            let context = try #require(CGContext(
                data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var count = 0
            for index in stride(from: 0, to: bytes.count, by: 4) where match(Int(bytes[index]), Int(bytes[index + 1]), Int(bytes[index + 2])) {
                count += 1
            }
            return count
        }
    }
}
