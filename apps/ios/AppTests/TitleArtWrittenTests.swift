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
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let title = "Irans Frauen – Die andere Hälfte der Geschichte"

        @Test(arguments: ["closed", "wide"])
        func aLongHeroTitleKeepsItsWordSpaces(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let lines = poseName == "wide" ? 2 : 1
            let view = VStack(alignment: .leading, spacing: 24) {
                // The series hero's no-logo title, as `TitleTreatment` sets it.
                TitleArt(logo: "", title: Self.title, variant: .hero, box: CGSize(width: 240, height: 60), lines: lines)
                    .recordsSnapshotFrame("written-title")
                TitleArt(logo: "", title: "Dark", variant: .hero, box: CGSize(width: 240, height: 60), lines: lines)
            }
            .padding(24)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color(.ground))

            let frames = try await FrameParity.frames(of: view, in: pose)
            let written = try #require(frames["written-title"])
            // Within its lines of display (48, 64 open wide) and its column.
            let lineHeight: CGFloat = poseName == "wide" ? 64 : 48
            #expect(written.height <= lineHeight * CGFloat(lines) + 1, "\(poseName): \(written.height) tall for \(lines) line(s)")
            #expect(written.maxX <= pose.size.width - pose.bar - 24 + 1)

            let window = try SnapshotWindow.show(view, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(800))
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try #require(SnapshotWindow.draw(window).pngData()).write(to: folder.appending(path: "title-art-long-\(poseName).png"))
            }
        }
    }
}
