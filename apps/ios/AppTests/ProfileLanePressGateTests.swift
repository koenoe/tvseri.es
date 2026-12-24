import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Overview's lanes press through the one press gate (`PressGate`,
    /// the web's `pressMark` in `ToggleEye`, `CatchUpRun` and `PausedRow`): a
    /// row that moves on under the finger is one press, one write. Each
    /// control is pressed once with nothing out (it writes), and once while
    /// a press of its key is out (it writes nothing).
    @MainActor
    struct ProfileLanePressGateTests {
        nonisolated struct Control: Sendable, CustomStringConvertible {
            let label: String
            let series: Int
            let key: PressGate.Key
            var description: String { label }
        }

        /// The demo owner's lanes (`DemoProfileData.overviewOwner`).
        nonisolated static let controls = [
            // Almost done's eye, The Bear.
            Control(label: "Mark S03E10 watched", series: 136_315, key: .next(series: 136_315)),
            // Out now's eye, Cupertino.
            Control(label: "Mark S04E01 watched", series: 303_630, key: .next(series: 303_630)),
            // Catching up's first chip.
            Control(label: "Mark up to S02E05 watched", series: 95396, key: .next(series: 95396)),
            // Paused's Snooze, The Lowdown. Stop watching asks first (LB18),
            // so its press writes nothing; its confirm goes through the same
            // gated `applyPausedAction` as Snooze.
            Control(label: "Snooze", series: 273_247, key: .paused(series: 273_247)),
        ]

        @Test(arguments: controls)
        func aLaneControlPressesOnlyWhileNothingOfItsKeyIsOut(_ control: Control) async throws {
            PressGate.shared.reset()
            defer { PressGate.shared.reset() }

            // Nothing out: the press writes.
            let first = try await Self.press(control, holding: false)
            #expect(first.contains("/api/app/series/\(control.series)/marks"), "\(control): the press wrote nothing: \(first)")
            PressGate.shared.reset()

            // A press of its key out: this one writes nothing.
            let second = try await Self.press(control, holding: true)
            #expect(!second.contains("/api/app/series/\(control.series)/marks"), "\(control): pressed past the gate")
        }

        // MARK: - What a press writes

        /// A missing episode's Undo puts it back whoever answered for it: a
        /// press whose write is still out, a mark or a skip made elsewhere.
        @Test(arguments: ["pressed", "watched", "skipped"])
        func theLedgersUndoAlwaysPutsTheEpisodeBack(_ answered: String) async throws {
            PressGate.shared.reset()
            defer { PressGate.shared.reset() }
            let page = try await Self.overview()
            defer { page.window.isHidden = true }
            let hole = Episode.Ref(seasonNumber: 3, episodeNumber: 4)
            let store = page.model.seriesStore
            if answered == "pressed" {
                let watched = try #require(AccessibilityTree.element(labelled: "Watched", in: page.window))
                #expect(watched.accessibilityActivate())
            } else {
                let season = DemoSeriesData.seasonNextUp.replacing(#""episodeNumber":4,"mark":"watched""#, with: #""episodeNumber":4,"mark":"\#(answered)""#)
                store.seed(136_315, season: try JSONDecoder().decode(Season.self, from: Data(season.utf8)))
            }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Undo", in: page.window) != nil }, limit: 60), "the row offers no Undo")
            let mark = store.entry(136_315).mark(of: hole)
            #expect(answered == "skipped" ? mark == .skipped : mark == .watched)

            let undo = try #require(AccessibilityTree.element(labelled: "Undo", in: page.window))
            #expect(undo.accessibilityActivate())
            let isBack = {
                let mark = store.entry(136_315).mark(of: hole)
                return mark != .watched && mark != .skipped
            }
            #expect(await SnapshotWindow.frames(until: isBack, limit: 60), "Undo left S03E04 \(answered)")
        }

        /// A later chip marks only what's still open before it: an episode
        /// already watched keeps the day it was watched.
        @Test func aChipLeavesWatchedEpisodesAlone() async throws {
            PressGate.shared.reset()
            defer { PressGate.shared.reset() }
            let page = try await Self.overview()
            defer { page.window.isHidden = true }
            let store = page.model.seriesStore
            // Severance's lane season, E05 watched on another page.
            let season = DemoSeriesData.seasonNextUp.replacing(#""episodeNumber":5,"mark":"next""#, with: #""episodeNumber":5,"mark":"watched""#)
            store.seed(95396, season: try JSONDecoder().decode(Season.self, from: Data(season.utf8)), number: 2)
            await SnapshotWindow.frames(5)

            let chip = try #require(AccessibilityTree.element(labelled: "Mark up to S02E06 watched", in: page.window))
            #expect(chip.accessibilityActivate())
            #expect(await SnapshotWindow.frames(until: { !store.entry(95396).savingRefs.isEmpty }, limit: 30), "the chip wrote nothing")
            #expect(store.entry(95396).savingRefs == [Episode.Ref(seasonNumber: 2, episodeNumber: 6)])
        }

        private static func overview() async throws -> (window: UIWindow, model: AppModel) {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "alex")
            let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: .overview))
                .environment(model)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.tall)
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Mark up to S02E06 watched", in: window) != nil }, limit: 300), "the lanes never drew")
            return (window, model)
        }

        /// The owner's Overview, the control pressed as VoiceOver would; the
        /// requests sent after the press.
        private static func press(_ control: Control, holding: Bool) async throws -> [String] {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log))
            await model.refresh()
            let session = ProfileSession(username: "alex")
            let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: .overview))
                .environment(model)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: control.label, in: window) != nil }, limit: 300), "\(control): never drawn")
            let element = try #require(AccessibilityTree.element(labelled: control.label, in: window))

            var hold: Task<Void, Never>?
            if holding {
                let out = Task<Void, Never> { try? await Task.sleep(for: .seconds(30)) }
                hold = out
                PressGate.shared.press(control.key, nil) { out }
            }
            defer { hold?.cancel() }
            let before = log.all.count
            element.accessibilityActivate()
            // The demo's mark write answers after 1.5 s; the request is sent at once.
            await SnapshotWindow.frames(30)
            return Array(log.all.dropFirst(before))
        }
    }
}
