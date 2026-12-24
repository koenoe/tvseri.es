import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A hero's written title (no TMDB logo) that is too long for its lines
    /// steps down to fit with its word spaces whole: the tracking stays in
    /// em at every step, as the web's `-0.03em` (owner, 10 Dec: "Irans
    /// Frauen – Die andere Hälfte der Geschichte" read as one word closed).
    @MainActor
    struct TitleArtWrittenTests {
        private static let title = "Irans Frauen – Die andere Hälfte der Geschichte"

        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func aLongHeroTitleKeepsItsWordSpaces(_ pose: SnapshotWindow.Pose) async throws {
            let lines = pose.name == "wide" ? 2 : 1
            let view = VStack(alignment: .leading, spacing: 24) {
                // The series hero's no-logo title, as `TitleTreatment` sets it.
                TitleArt(logo: "", title: Self.title, variant: .hero, box: CGSize(width: 240, height: 60), lines: lines)
                    .recordsSnapshotFrame("written-title")
                TitleArt(logo: "", title: "Dark", variant: .hero, box: CGSize(width: 240, height: 60), lines: lines)
            }
            .padding(24)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color(.ground))

            let window = try SnapshotWindow.show(view, in: pose)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["written-title"] != nil }))
            await SnapshotWindow.settle()
            let written = try #require(SnapshotFrames.frames["written-title"])
            // Within its lines of display (48, 64 open wide) and its column.
            let lineHeight: CGFloat = pose.name == "wide" ? 64 : 48
            #expect(written.height <= lineHeight * CGFloat(lines) + 1, "\(pose.name): \(written.height) tall for \(lines) line(s)")
            let image = SnapshotWindow.draw(window)
            SnapshotPNG.save(image, as: "title-art-long-\(pose.name)")

            // On its one line the ink is as wide as the token set at the
            // step it took: closed-up spaces draw it narrower.
            guard lines == 1 else { return }
            let scale = image.scale
            let row = written.applying(CGAffineTransform(scaleX: scale, y: scale)).integral
            let drawn = try Self.ink(#require(image.cgImage?.cropping(to: row)), scale: scale)
            let spec = KitFont.display.spec(wide: false)
            let steps = try [1, 0.85, 0.72, 0.6, 0.5, 0.4].map { step in
                let text = Text(verbatim: Self.title)
                    .kitFont(.display, size: spec.size * step, lineHeight: spec.lineHeight * step)
                    .foregroundStyle(.white)
                    .fixedSize()
                    .padding(4)
                    .background(.black)
                let renderer = ImageRenderer(content: text)
                renderer.scale = scale
                return try Self.ink(#require(renderer.cgImage), scale: scale)
            }
            let step = try #require(steps.min { abs($0.height - drawn.height) < abs($1.height - drawn.height) })
            #expect(abs(step.height - drawn.height) < 1, "\(drawn.size): no step of \(steps.map(\.size))")
            #expect(abs(step.width - drawn.width) < 2, "\(drawn.width) wide, \(step.width) at its size: its word spaces closed up")
        }

        /// The box the white words fill.
        private static func ink(_ image: CGImage, scale: CGFloat) throws -> CGRect {
            try #require(Pixels(image, scale: scale).matching { r, g, b in min(r, g, b) > 160 }.box)
        }
    }
}
