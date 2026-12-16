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
        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func openingRendersAcrossEveryDuoPose(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: nil, model: model), onClose: {}).environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let heading = await element(in: window) { $0 == "Welcome" }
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

        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func eachStepOpensDirectlyAcrossEveryDuoPose(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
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
                    WelcomeCover(run: WelcomeRun(at: part, model: model), onClose: {}).environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                AccessibilityTree.enable()

                let heading = await element(in: window) { $0 == expectedTitle }
                #expect(heading != nil, "\(poseName) \(slug): missing heading \(expectedTitle)")
                // Let async step data (services, suggestions, the viewer's
                // states) land and the primary label's count roll finish
                // before the shot; a busy machine needs more than a beat.
                try? await Task.sleep(for: .milliseconds(700))

                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(
                        SnapshotWindow.draw(window),
                        to: URL(filePath: folder).appending(path: "welcome-\(slug)-\(poseName).png")
                    )
                }
            }
        }

        @Test(arguments: ["closed", "wide", "promax"])
        func seriesCardFollowsSeriesHeroOrder(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let welcome = try JSONDecoder().decode(Welcome.self, from: Data(DemoWelcomeData.welcome.utf8))
            let tile = WelcomeTile(
                backdropColor: "#1c2223",
                poster: nil,
                premiere: nil,
                seriesId: 153312,
                slug: "tulsa-king",
                state: nil,
                subline: "Paramount+",
                title: "Tulsa King"
            )
            let window = try SnapshotWindow.show(
                WelcomeSeriesCard(
                    part: .watching,
                    tile: tile,
                    welcome: welcome,
                    onBackdrop: { _, _ in },
                    onAnswer: { _, _ in }
                )
                .environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let question = await element(in: window) { $0 == welcome.watching.question }
            #expect(question != nil, "\(poseName): missing watching question")
            let rating = await element(in: window) { $0.contains("IMDb") || $0.contains("out of 10") }
            #expect(rating != nil, "\(poseName): missing IMDb rating below synopsis")

            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(
                    SnapshotWindow.draw(window),
                    to: URL(filePath: folder).appending(path: "welcome-series-card-\(poseName).png")
                )
            }
        }

        @Test(arguments: ["closed", "tall", "wide", "promax"])
        func finishSettingUpRowRendersCleanlyAcrossDuoPoses(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let setup = AppSetup(
                action: "Bring in watch history",
                bars: [
                    .init(done: true, part: .services),
                    .init(done: true, part: .watching),
                    .init(done: true, part: .watched),
                    .init(done: true, part: .username),
                    .init(done: false, part: .history),
                ],
                body: "Connect a service and every episode you’ve watched there comes in, with its date, and keeps coming in.",
                count: "4 of 5",
                doneCount: 4,
                empty: .init(
                    thisWeek: .init(
                        action: "Add series you follow",
                        body: "Follow a series and its next episodes and premieres land on your calendar.",
                        part: .watching,
                        title: "Nothing coming up yet"
                    )
                ),
                handle: "koen",
                heading: "Bring in your watch history",
                line: "Bring in your history next · 4 of 5 done",
                next: .history,
                posters: [],
                preview: .init(address: "tvseri.es/u/", available: "Available · yours immediately", code: "S02E05", you: "you"),
                title: "Finish setting up",
                total: 5
            )
            let sample = VStack(alignment: .leading, spacing: Spacing.s32) {
                FinishSettingUpRow(setup: setup)
                VStack(alignment: .leading, spacing: Spacing.headGap) {
                    SectionHeader(
                        verbatim: "This week for you",
                        subtitle: "From the series you follow",
                        subtitleGlyph: .calendar13,
                        style: .row
                    )
                    SetupEmptyCard(empty: setup.empty.thisWeek, glyph: .calendar18)
                }
            }
            .padding(Spacing.page)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color(.ground))

            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(sample.environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let button = await element(in: window) { $0 == setup.action }
            #expect(button != nil, "\(poseName): missing Finish setting up Continue button")

            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(
                    SnapshotWindow.draw(window),
                    to: URL(filePath: folder).appending(path: "welcome-setup-row-\(poseName).png")
                )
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
