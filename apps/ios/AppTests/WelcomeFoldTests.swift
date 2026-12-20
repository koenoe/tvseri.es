import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome folds and turns mid-run without holding the main thread
    /// (bb710872a: turning the Duo open with the series card up hung the
    /// app). Each step, and the series card in each pose's form, goes
    /// through the device's two folds: closed → open wide → closed, and
    /// held tall → open wide (a turn) → held tall. A main thread silent for
    /// 8 s stops the run with the case's name, as the device's watchdog would.
    @MainActor
    struct WelcomeFoldTests {
        static let paths: [[SnapshotWindow.Pose]] = [
            [SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.closed],
            [SnapshotWindow.tall, SnapshotWindow.wide, SnapshotWindow.tall],
        ]

        /// A fold's layout and the frames after it; a layout that goes round
        /// (a measured height fed back as a minimum) blows through it.
        static let budget = Duration.seconds(1)

        static let tile = WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seriesId: 153312,
            slug: "tulsa-king",
            state: nil,
            subline: "Paramount+",
            title: "Tulsa King"
        )

        enum Step: String, CaseIterable, CustomTestStringConvertible {
            case opening, services, watching, watched, username, history

            var testDescription: String { rawValue }

            var part: SetupPart? {
                switch self {
                case .opening: nil
                case .services: .services
                case .watching: .watching
                case .watched: .watched
                case .username: .username
                case .history: .history
                }
            }
        }

        /// Every step folds both ways and hands the main thread back.
        @Test(arguments: Step.allCases)
        func aStepFoldsAndTurns(_ step: Step) async throws {
            for path in Self.paths {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let run = WelcomeRun(at: step.part, model: model)
                let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: path[0])
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600), "\(step): the welcome never loaded")
                await SnapshotWindow.settle()
                try await Self.fold(window, along: path, label: "\(step)")
                #expect(run.session.flow.part == step.part, "\(step): a fold moved the step")
            }
        }

        /// The series card follows the pose through both folds (the sheet held
        /// tall, the fitted card closed, the modal open wide), and the held-tall
        /// sheet, with its measured detent, turns open wide and back without a
        /// stall (bb710872a). A window resize isn't the device's turn: the
        /// detents that hung there pass here too, so this guards stalls of
        /// our own, and the zoom stays off until a turn proves it on the Duo.
        @Test func theSeriesCardFoldsAndTurnsInEveryForm() async throws {
            for path in Self.paths {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let run = WelcomeRun(at: .watching, model: model)
                let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: path[0])
                defer {
                    window.rootViewController?.dismiss(animated: false)
                    window.isHidden = true
                }
                #expect(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600))
                await SnapshotWindow.settle()
                run.cardPresenter.open(WelcomeCardOverlay(part: .watching, tile: Self.tile))
                #expect(await SnapshotWindow.frames(until: { run.cardPresenter.activeTarget != nil }, limit: 300))
                if path[0].name == "tall" {
                    #expect(
                        await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController != nil }, limit: 300),
                        "held tall: the card's sheet never presented"
                    )
                }
                try await Task.sleep(for: .milliseconds(600))
                try await Self.fold(window, along: path, label: "card from \(path[0].name)")
                #expect(run.cardPresenter.activeTarget?.tile.seriesId == Self.tile.seriesId, "card from \(path[0].name): a fold lost the card")
            }
        }

        /// The sheet measures only where it is the form (held tall, an
        /// upright iPhone), so its detent never changes while the window
        /// turns or unfolds.
        @Test func theCardMeasuresOnlyWhereItIsASheet() {
            for (pose, safeTop, atFoot) in [(Pose.closed, CGFloat(0), false), (.closed, 62, true), (.tall, 84, true), (.wide, 0, false)] {
                for isSheet in [true, false] {
                    #expect(WelcomeSeriesCard.measuresAsSheet(pose: pose, windowSafeTop: safeTop, isSheet: isSheet) == (atFoot && isSheet))
                }
            }
        }

        /// Closed, the card hugs its content (d74d8d811: it filled the
        /// window) and sits on the foot, 8 above the bezel (89f7f67c8: it
        /// floated over a gap), whatever the step under it.
        @Test func theClosedCardFitsAndSitsOnTheFoot() async throws {
            for part in [SetupPart.watching, .watched] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let run = WelcomeRun(at: part, model: model)
                let pose = SnapshotWindow.closed
                let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600))
                await SnapshotWindow.settle()
                SnapshotFrames.frames["welcome-card"] = nil
                run.cardPresenter.open(WelcomeCardOverlay(part: part, tile: Self.tile))
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-card"] != nil }, limit: 300), "\(part): the closed card never showed")
                try await Task.sleep(for: .milliseconds(700))
                let card = try #require(SnapshotFrames.frames["welcome-card"])
                // The card's cap is the window less 12 above and 8 below
                // (`ClosedBottomCard`); a fitted card stops at its content.
                let cap = pose.size.height - Spacing.s12 - Spacing.s8
                #expect(card.height < cap - 1, "\(part): the card filled the window (\(card))")
                #expect(abs(card.maxY - (pose.size.height - Spacing.s8)) <= 1, "\(part): the card's foot is \(card.maxY), not 8 above the bezel")
            }
        }

        private static func fold(_ window: UIWindow, along path: [SnapshotWindow.Pose], label: String) async throws {
            for (from, to) in zip(path, path.dropFirst()) {
                let name = "\(label) \(from.name)→\(to.name)"
                let watch = MainThreadWatch(name)
                let clock = ContinuousClock()
                let start = clock.now
                window.frame = CGRect(origin: .zero, size: to.size)
                window.layoutIfNeeded()
                let sync = start.duration(to: clock.now)
                try await Task.sleep(for: .seconds(1))
                let stall = watch.stop()
                print("WELCOME FOLD \(name): layout \(sync.ms) ms, longest stall \(stall.ms) ms")
                #expect(sync < budget, "\(name): the fold's layout held the main thread \(sync.ms) ms")
                #expect(stall < budget, "\(name): the main thread stalled \(stall.ms) ms")
            }
        }
    }
}
