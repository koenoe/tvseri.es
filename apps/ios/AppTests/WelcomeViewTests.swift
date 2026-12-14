import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Welcome cover across every Duo pose: opening screen and each of the
    /// five steps render cleanly without clipping, with native toolbar and
    /// floating bottom primary capsule.
    @MainActor
    struct WelcomeViewTests {
        @Test(arguments: ["closed", "tall", "wide"])
        func openingRendersAcrossEveryDuoPose(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(
                WelcomeCover(startPart: nil, onClose: {}).environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let heading = await element(in: window) { $0 == "Welcome to tvseri.es" }
            #expect(heading != nil, "\(poseName): missing Welcome intro title")
            let start = await element(in: window) { $0 == "Start" }
            #expect(start != nil, "\(poseName): missing Start button")
            if let start {
                let frame = AccessibilityTree.frame(of: start, in: window)
                #expect(
                    frame.maxY <= window.bounds.height + 1 && frame.minY >= 0,
                    "\(poseName): Start button clipped off-screen (\(frame) vs \(window.bounds))"
                )
            }

            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(
                    SnapshotWindow.draw(window),
                    to: URL(filePath: folder).appending(path: "welcome-intro-\(poseName).png")
                )
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func eachStepOpensDirectlyAcrossEveryDuoPose(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let steps: [(SetupPart, String, String)] = [
                (.services, "Which services do you use?", "services"),
                (.watching, "What are you watching?", "watching"),
                (.watched, "What have you watched?", "watched"),
                (.username, "Pick a username", "username"),
                (.history, "Bring in the rest", "history"),
            ]

            for (part, expectedTitle, slug) in steps {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let window = try SnapshotWindow.show(
                    WelcomeCover(startPart: part, onClose: {}).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                AccessibilityTree.enable()

                let heading = await element(in: window) { $0 == expectedTitle }
                #expect(heading != nil, "\(poseName) \(slug): missing heading \(expectedTitle)")

                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(
                        SnapshotWindow.draw(window),
                        to: URL(filePath: folder).appending(path: "welcome-\(slug)-\(poseName).png")
                    )
                }
            }
        }

        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }
    }
}
