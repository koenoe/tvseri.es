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

        /// The art's services as the server names them (`preview.services`).
        private static let stageServices: [SetupPart: [AppSetup.Preview.Service]] = [
            .services: [
                .init(connection: "netflix", id: 8, logo: "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", name: "Netflix"),
                .init(connection: "bbc", id: 38, logo: "https://image.tmdb.org/t/p/w92/nc8Tpsr8SqCbsTUogPDD06gGzB3.jpg", name: "BBC iPlayer"),
                .init(connection: "appletv", id: 350, logo: "https://image.tmdb.org/t/p/w92/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg", name: "Apple TV+"),
                .init(connection: "prime", id: 9, logo: "https://image.tmdb.org/t/p/w92/pvske1MyAoymrs5bguRfVqYiM9a.jpg", name: "Prime Video"),
                .init(connection: "disney", id: 337, logo: "https://image.tmdb.org/t/p/w92/97yvRBw1GzX7fXprcF80er19ot.jpg", name: "Disney+"),
                .init(connection: "paramount", id: 531, logo: "https://image.tmdb.org/t/p/w92/h5DcR0J2EESLitnhR8xLG1QymTE.jpg", name: "Paramount+"),
            ],
            .history: [
                .init(connection: "netflix", id: 8, logo: "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", name: "Netflix"),
                .init(connection: "prime", id: 9, logo: "https://image.tmdb.org/t/p/w92/pvske1MyAoymrs5bguRfVqYiM9a.jpg", name: "Prime Video"),
                .init(id: 0, logo: "https://image.tmdb.org/t/p/w92/vLZKlXUNDcZR7ilvfY9Wr9k80FZ.jpg", name: "Plex"),
            ],
        ]

        private static func setup(at next: SetupPart, services: [AppSetup.Preview.Service]) -> AppSetup {
            let parts: [SetupPart] = [.services, .watching, .watched, .username, .history]
            let done = next == .history ? 4 : 0
            return AppSetup(
                action: next == .history ? "Connect a service" : "Pick services",
                bars: parts.enumerated().map { .init(done: $0.offset < done, part: $0.element) },
                body: next == .history
                    ? "Connect a service and every episode you’ve watched there comes in with its date, then each new one as you watch."
                    : "Pick the services you use. Every series page then says whether it’s on one of yours.",
                close: .init(label: "Close Finish setting up", toast: "Setup closed. You can connect a service any time in Settings.", undo: "Undo"),
                count: "\(done) of 5",
                doneCount: done,
                empty: .init(
                    thisWeek: .init(
                        action: "Add series you follow",
                        body: "Follow a series and its next episodes and premieres land on your calendar.",
                        part: .watching,
                        title: "Nothing coming up yet"
                    )
                ),
                handle: "koen",
                heading: next == .history ? "Bring in your watch history" : "Where do you watch?",
                line: next == .history ? "Bring in your history next · 4 of 5 done" : "Your services next · 0 of 5 done",
                next: next,
                posters: [],
                preview: .init(address: "tvseri.es/u/", available: "Available · yours immediately", code: "S02E05", services: services, you: "you"),
                title: "Finish setting up",
                total: 5
            )
        }

        /// Finish setting up in every pose, at the services and history
        /// steps: open wide its stage draws exactly the server's services
        /// (their names and logos), nothing invented; with none named it
        /// draws no service tiles at all.
        @Test(arguments: ["closed", "tall", "wide", "promax"], [SetupPart.services, .history])
        func finishSettingUpRowDrawsTheServersServices(_ poseName: String, _ next: SetupPart) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let services = try #require(Self.stageServices[next])
            for named in [services, []] {
                let setup = Self.setup(at: next, services: named)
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
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(sample.environment(model), in: pose)
                defer { window.isHidden = true }
                AccessibilityTree.enable()

                let button = await element(in: window) { $0 == setup.action }
                #expect(button != nil, "\(poseName): missing Finish setting up's button")

                let drawn = Set(SnapshotFrames.mounted.filter { $0.key.hasPrefix("setup-service ") && $0.value > 0 }.keys)
                // the stage shows only where the card is wide; wherever it
                // draws, it draws the server's services and nothing else
                if named.isEmpty {
                    #expect(drawn.isEmpty, "\(poseName) \(next): invented tiles \(drawn)")
                } else if !drawn.isEmpty {
                    #expect(drawn == Set(named.map(SetupPreviewStage.frameName)), "\(poseName) \(next): the stage drew \(drawn)")
                }

                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"], !named.isEmpty {
                    // the logos come over the network: give them a moment
                    try? await Task.sleep(for: .seconds(3))
                    await SnapshotWindow.frames(10)
                    SnapshotPNG.write(
                        SnapshotWindow.draw(window),
                        to: URL(filePath: folder).appending(path: "welcome-setup-row-\(next.rawValue)-\(poseName).png")
                    )
                }
            }
        }

        /// Open wide, the stage is on screen, so it draws them all.
        @Test func finishSettingUpRowsStageDrawsEveryServiceOpenWide() async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == "wide" })
            let services = try #require(Self.stageServices[.services])
            let setup = Self.setup(at: .services, services: services)
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(
                FinishSettingUpRow(setup: setup).padding(Spacing.page).environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            let expected = Set(services.map(SetupPreviewStage.frameName))
            let drewAll = await SnapshotWindow.frames(until: {
                expected.isSubset(of: Set(SnapshotFrames.mounted.filter { $0.value > 0 }.keys))
            }, limit: 240)
            #expect(drewAll, "open wide the stage never drew the server's six services")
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
