import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A ghost never shows a colour (DESIGN.md, Loading; owner, 12 Dec: the
    /// IMDb star drew as a yellow block on a loading series page, as
    /// redaction keeps a view's foreground style). The loading Series, Person
    /// and Episode pages carry no hued pixel in any pose: every tint that can
    /// show on a placeholder is `GhostlessTint`.
    @MainActor
    struct GhostColourTests {
        enum Page: String, CaseIterable {
            case series, person, episode
        }

        @Test(arguments: Page.allCases, ["closed", "tall", "wide"])
        func aLoadingPageHasNoColour(_ page: Page, _ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(Self.view(page), in: pose)
            defer { window.isHidden = true }
            // The episode sheet records no frames: a settled window then.
            await SnapshotWindow.frames(until: { !SnapshotFrames.frames.isEmpty }, limit: page == .episode ? 30 : 300)
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames }, quiet: 10, limit: 300)
            let image = SnapshotWindow.draw(window)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(image, to: URL(filePath: folder).appending(path: "ghost-colour-\(page)-\(poseName).png"))
            }
            let hued = try RenderedPixels.hued(in: image)
            #expect(hued.count == 0, "\(page) \(poseName): \(hued.count) hued pixels in \(hued.box)")
        }

        private static func view(_ page: Page) -> some View {
            let model = DemoServices.model(.loading)
            let screen: AnyView = switch page {
            case .series:
                AnyView(SeriesScreen(id: 153_312).toolbarVisibility(.hidden, for: .navigationBar))
            case .person:
                AnyView(PersonScreen(route: PersonRoute(id: 17_419, name: "Sylvester Stallone")).toolbarVisibility(.hidden, for: .navigationBar))
            case .episode:
                AnyView(EpisodeSheet(series: .placeholder, start: Episode.Ref(seasonNumber: 1, episodeNumber: 1), onClose: {}))
            }
            return NavigationStack { screen }.environment(model)
        }
    }
}
