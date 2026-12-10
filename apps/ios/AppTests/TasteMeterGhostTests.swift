import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A ghost never shows a value or its colour (owner on the Duo, 9 Dec:
    /// a member's match drew green while loading, then their real colour).
    /// On a placeholder answer the taste meter and the visitor's match card
    /// are flat ghosts: white/5, no tier colour, glow or bloom, in every pose.
    @MainActor
    struct TasteMeterGhostTests {
        @Test func aLoadingMatchHasNoHueInAnyPose() async throws {
            let model = DemoServices.model(.signedIn)
            let match = try #require(ProfileOverview.placeholder(owner: false).visitor?.match)
            #expect(match.level == .super, "the placeholder answer carries a level a ghost must hide")
            for pose in SnapshotWindow.all {
                let view = VStack(alignment: .leading, spacing: Spacing.s24) {
                    TasteLevelMeter(level: .super, size: .card)
                    TasteLevelMeter(level: .high, size: .row)
                    TasteLevelMeter(level: .medium, size: .chip)
                    ProfileVisitorMatchCard(
                        session: ProfileSession(username: "juno"),
                        match: match,
                        username: "juno",
                        toast: ToastCenter()
                    )
                }
                .padding(Spacing.page)
                .placeholderPage()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))
                .environment(model)

                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(30)
                let image = SnapshotWindow.draw(window)
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    try image.pngData()?.write(to: URL(filePath: folder).appending(path: "match-ghost-\(pose.name).png"))
                }
                let hued = try Self.huedPixels(in: image)
                #expect(hued == 0, "\(pose.name): \(hued) pixels carry a tier's colour while loading")
            }
        }

        /// Pixels whose channels differ by more than a neutral grey's: a
        /// tier's colour, its glow or its bloom. The ground's own cast is
        /// well under it.
        private static func huedPixels(in image: UIImage) throws -> Int {
            let cg = try #require(image.cgImage)
            let width = cg.width, height = cg.height
            var bytes = [UInt8](repeating: 0, count: width * height * 4)
            let space = CGColorSpaceCreateDeviceRGB()
            let context = try #require(CGContext(
                data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var count = 0
            for index in stride(from: 0, to: bytes.count, by: 4) {
                let r = Int(bytes[index]), g = Int(bytes[index + 1]), b = Int(bytes[index + 2])
                if max(r, g, b) - min(r, g, b) > 24 { count += 1 }
            }
            return count
        }
    }
}
