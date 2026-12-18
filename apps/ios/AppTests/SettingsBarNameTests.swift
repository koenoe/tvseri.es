import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A page's name stands once (18 Dec: "Connected apps" in the bar and
    /// right under it): in its heading, and in the bar only while that has
    /// scrolled away. The list has no heading, so its bar keeps "Settings".
    @MainActor
    struct SettingsBarNameTests {
        private var isInBar: Bool { (SnapshotFrames.mounted["settings-bar-name"] ?? 0) > 0 }

        @Test(arguments: ["closed", "tall"], [nil, SettingsSection.connectedApps, .services, .yourData, .acknowledgements])
        func thePagesNameStandsOnce(_ poseName: String, _ section: SettingsSection?) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let body = try PassOpenTests.ten()
            let model = DemoServices.model(.signedIn, answers: ["/api/app/me/connections": body])
            await model.refresh()
            var navigation = SettingsNavigation()
            if let section { navigation.open(section) }
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: pose.bar).environment(model), in: pose)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            #expect(isInBar == (section == nil), "\(poseName) \(String(describing: section)) at rest")
            if let section, let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "bar-\(section)-\(poseName).png"))
            }
            guard section != nil else { return }

            // Held tall the short pages stand whole: nothing goes away
            guard let scroll = SnapshotWindow.primaryScroll(in: window) else {
                return #expect(section != .connectedApps, "\(poseName): ten passes and nothing to scroll")
            }
            let top = scroll.contentOffset
            scroll.contentOffset.y = top.y + 120
            await SnapshotWindow.frames(until: { isInBar }, limit: 60)
            #expect(isInBar, "\(poseName) \(String(describing: section)): scrolled away, and no name in the bar")
            await SnapshotWindow.frames(20)
            if let section, let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "bar-\(section)-\(poseName)-scrolled.png"))
            }
            scroll.contentOffset = top
            await SnapshotWindow.frames(until: { !isInBar }, limit: 60)
            #expect(!isInBar, "\(poseName) \(String(describing: section)): back at the top, the name twice")
        }
    }
}
