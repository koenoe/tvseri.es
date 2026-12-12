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
                    SnapshotPNG.write(image, to: URL(filePath: folder).appending(path: "match-ghost-\(pose.name).png"))
                }
                let hued = try RenderedPixels.hued(in: image).count
                #expect(hued == 0, "\(pose.name): \(hued) pixels carry a tier's colour while loading")
            }
        }

        /// The match card's count stays one line at any width (owner, 11 Dec:
        /// in a narrow card "60 shared series" ran a letter a line): beside
        /// the meter, under it, or gone; and the New to you head never cuts
        /// "from".
        @Test(arguments: [140.0, 180.0, 240.0, 360.0])
        func theMatchCardsCountNeverWraps(_ width: Double) async throws {
            let model = DemoServices.model(.signedIn)
            let decoded = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewVisitor.utf8))
            let match = try #require(decoded.visitor?.match)
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let view = ProfileVisitorMatchCard(session: ProfileSession(username: "dmbhaggis"), match: match, username: "dmbhaggis", toast: ToastCenter())
                .frame(width: width)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color(.ground))
                .environment(model)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(30)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "match-card-\(Int(width)).png"))
            }
            if (SnapshotFrames.mounted["match-shared"] ?? 0) > 0, let shared = SnapshotFrames.frames["match-shared"] {
                #expect(shared.height < 24, "\(width): the count is \(shared.height) tall, wrapped")
                #expect(shared.maxX <= width + 0.5, "\(width): the count runs out of the card to \(shared.maxX)")
            }
            if width >= 240 { #expect((SnapshotFrames.mounted["match-shared"] ?? 0) > 0, "\(width): no count with room for it") }
            if let head = SnapshotFrames.frames["match-new-to-you-head"] {
                #expect(head.maxX <= width + 0.5, "\(width): New to you's head runs to \(head.maxX)")
            }
        }
    }
}
