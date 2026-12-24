import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome in every pose: its opening's Start in the window, each
    /// step under its own heading, the series card's order and Finish
    /// setting up's art.
    @MainActor
    struct WelcomeViewTests {
        @Test(arguments: SnapshotWindow.welcomePoses)
        func openingRendersAcrossEveryDuoPose(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: nil, model: model), onClose: {}).environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let heading = await AccessibilityTree.element(in: window) { $0 == "Welcome" }
            #expect(heading != nil, "\(pose.name): missing Welcome intro title")
            let start = await AccessibilityTree.element(in: window) { $0 == "Start" }
            #expect(start != nil, "\(pose.name): missing Start button")
            if let start {
                let frame = AccessibilityTree.frame(of: start, in: window)
                #expect(
                    frame.maxY <= window.bounds.height + 1 && frame.minY >= 0,
                    "\(pose.name): Start button clipped off-screen (\(frame) vs \(window.bounds))"
                )
            }

            SnapshotPNG.save(window, as: "welcome-intro-\(pose.name)")
        }

        @Test(arguments: SnapshotWindow.welcomePoses)
        func eachStepOpensDirectlyAcrossEveryDuoPose(_ pose: SnapshotWindow.Pose) async throws {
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

                let heading = await AccessibilityTree.element(in: window) { $0 == expectedTitle }
                #expect(heading != nil, "\(pose.name) \(slug): missing heading \(expectedTitle)")
                await SnapshotPNG.save(settled: window, as: "welcome-\(slug)-\(pose.name)")
            }
        }

        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.proMax])
        func seriesCardFollowsSeriesHeroOrder(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let welcome = try JSONDecoder().decode(Welcome.self, from: Data(DemoWelcomeData.welcome.utf8))
            let synopsis = Welcome.excerpt(try JSONDecoder().decode(Series.self, from: Data(DemoTulsaKingData.series.utf8)).description)
            let window = try SnapshotWindow.show(
                WelcomeSeriesCard(
                    part: .watching,
                    tile: .tulsaKing(),
                    welcome: welcome,
                    onBackdrop: { _, _ in },
                    onAnswer: { _, _ in }
                )
                .environment(model),
                in: pose
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let rating = try #require(await AccessibilityTree.element(in: window) { $0.contains("IMDb") || $0.contains("out of 10") }, "\(pose.name): no IMDb rating")
            let question = try #require(await AccessibilityTree.element(in: window) { $0 == welcome.watching.question }, "\(pose.name): no question")
            let words = try #require(await AccessibilityTree.element(in: window) { $0 == synopsis }, "\(pose.name): no synopsis")
            await SnapshotWindow.settle()
            let order = [words, rating, question].map { AccessibilityTree.frame(of: $0, in: window) }
            #expect(order[0].maxY <= order[1].minY && order[1].maxY <= order[2].minY, "\(pose.name): synopsis, rating, question at \(order)")

            SnapshotPNG.save(window, as: "welcome-series-card-\(pose.name)")
        }

        /// The art's services as the server names them (`preview.services`).
        private static let services: [AppSetup.Preview.Service] = [
            .init(connection: "netflix", id: 8, logo: TestPictures.square.absoluteString, name: "Netflix"),
            .init(connection: "prime", id: 9, logo: TestPictures.square.absoluteString, name: "Prime Video"),
            .init(connection: "bbc", id: 38, logo: TestPictures.square.absoluteString, name: "BBC iPlayer"),
            .init(connection: "appletv", id: 350, logo: TestPictures.square.absoluteString, name: "Apple TV+"),
            .init(connection: "disney", id: 337, logo: TestPictures.square.absoluteString, name: "Disney+"),
            .init(connection: "paramount", id: 531, logo: TestPictures.square.absoluteString, name: "Paramount+"),
        ]

        /// Finish setting up in every pose, at the services and history
        /// steps: open wide its stage draws exactly the server's services,
        /// nothing invented, and no service tile when none is named; the
        /// other poses have no stage.
        @Test(arguments: SnapshotWindow.welcomePoses, [SetupPart.services, .history])
        func finishSettingUpRowDrawsTheServersServices(_ pose: SnapshotWindow.Pose, _ next: SetupPart) async throws {
            // The history's stack holds three.
            let services = next == .history ? Array(Self.services.prefix(3)) : Self.services
            for named in [services, []] {
                let setup = try next == .history ? AppSetup.atHistory(named) : AppSetup.atServices(named)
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
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(sample.environment(model), in: pose)
                defer { window.isHidden = true }
                AccessibilityTree.enable()

                let button = await AccessibilityTree.element(in: window) { $0 == setup.action }
                #expect(button != nil, "\(pose.name): missing Finish setting up's button")

                let expected = pose.name == "wide" ? Set(named.map(SetupPreviewStage.frameName)) : []
                let drawn = { Set(SnapshotFrames.mounted.filter { $0.key.hasPrefix("setup-service ") && $0.value > 0 }.keys) }
                await SnapshotWindow.frames(until: { drawn() == expected }, limit: 240)
                await SnapshotWindow.settle()
                #expect(drawn() == expected, "\(pose.name) \(next): the stage drew \(drawn())")

                if !named.isEmpty { SnapshotPNG.save(window, as: "welcome-setup-row-\(next.rawValue)-\(pose.name)") }
            }
        }
    }
}
