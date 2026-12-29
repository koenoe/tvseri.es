import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct WelcomeRecoveryTests {
        @Observable final class Scene {
            var phase = ScenePhase.active
        }

        private struct Host: View {
            let scene: Scene
            let run: WelcomeRun

            var body: some View {
                WelcomeCover(run: run, onClose: {}).environment(\.scenePhase, scene.phase)
            }
        }

        @Test func returningFromConnectingReadsThePassesAgain() async throws {
            let book = DemoBook()
            let model = DemoServices.model(.signedIn, book: book)
            await model.refresh()
            let scene = Scene()
            let run = WelcomeRun(at: .history, model: model)
            let window = try SnapshotWindow.show(Host(scene: scene, run: run).environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { run.settings.welcomeHistory != nil }))
            await SnapshotWindow.settle()
            scene.phase = .background
            await SnapshotWindow.settle()
            book["/api/app/welcome/history"] = DemoContract.answer("welcome-history/brought-in")
            scene.phase = .active
            #expect(await SnapshotWindow.frames(until: { run.settings.welcomeHistory?.foot.primary == true }))
        }

        @Test func retryingTheWelcomeReloadsServices() async throws {
            AccessibilityTree.enable()
            let outages = DemoOutages([.welcome])
            let book = DemoBook()
            let path = "/api/app/me/watch-providers"
            book[path] = "{}"
            let model = DemoServices.model(.signedIn, book: book, outages: outages)
            await model.refresh()
            let run = WelcomeRun(at: .services, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { run.session.failed && run.settings.servicesFailed }))
            let retry = try #require(await AccessibilityTree.element(in: window) { $0 == model.config.welcome.tryAgain })
            outages.heal()
            book[path] = nil
            try #require(retry.accessibilityActivate())
            try #require(await SnapshotWindow.frames(until: { run.session.welcome != nil }))
            #expect(await SnapshotWindow.frames(until: { run.settings.services != nil }))
            #expect(!run.settings.servicesFailed)
        }

        @Test func theSeriesCanBeRetriedInPlace() async throws {
            AccessibilityTree.enable()
            let tile = WelcomeTile.tulsaKing()
            let path = "/api/app/series/\(tile.seriesId)"
            let book = DemoBook()
            book[path] = "{}"
            let model = DemoServices.model(.signedIn, book: book)
            await model.refresh()
            let run = WelcomeRun(at: .watching, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { run.session.welcome != nil }))
            SnapshotFrames.frames["welcome-card-logo"] = nil
            run.cardPresenter.open(WelcomeCardOverlay(part: .watching, tile: tile))
            let retry = try #require(await AccessibilityTree.element(in: window) { $0 == "Try again" })
            book[path] = nil
            try #require(retry.accessibilityActivate())
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-card-logo"] != nil }))
        }
    }
}
