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
            var settings = false

            var body: some View {
                Group {
                    if settings {
                        ConnectedAppsView(data: run.settings, onOpenPass: { _ in })
                    } else {
                        WelcomeCover(run: run, onClose: {})
                    }
                }
                .environment(\.scenePhase, scene.phase)
            }
        }

        @Test(arguments: [false, true])
        func returningFromTheBackgroundRetriesAFailedPage(settings: Bool) async throws {
            let path = settings ? "/api/app/me/connections" : "/api/app/welcome/history"
            let book = DemoBook()
            book[path] = "{}"
            let model = DemoServices.model(.signedIn, book: book)
            await model.refresh()
            let scene = Scene()
            let run = WelcomeRun(at: .history, model: model)
            let host = Host(scene: scene, run: run, settings: settings).environment(model)
            let window = try SnapshotWindow.show(host, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            let data = run.settings
            try #require(await SnapshotWindow.frames(until: {
                settings ? data.connectedAppsFailed : data.welcomeHistoryFailure != nil
            }))
            await SnapshotWindow.settle()
            book[path] = nil
            for phase in [ScenePhase.inactive, .active, .inactive, .background, .inactive] {
                scene.phase = phase
                await SnapshotWindow.frames(4)
                #expect(settings ? data.connectedAppsFailed : data.welcomeHistoryFailure != nil)
            }
            scene.phase = .active
            #expect(await SnapshotWindow.frames(until: {
                settings ? data.connectedApps != nil : data.welcomeHistory != nil
            }))
            #expect(!data.servicesSyncStale)
        }

        @Test func aSlowReturnCannotReplaceANewerPoll() async throws {
            let path = "/api/app/welcome/history"
            let gate = DemoGate([path])
            let log = RequestLog()
            let slow = AppModel(services: DemoServices.services(.signedIn, log: log, gates: [gate]))
            let poll = DemoServices.model(.signedIn, answers: [path: DemoContract.answer("welcome-history/brought-in")])
            await slow.refresh()
            await poll.refresh()
            let data = SettingsData()
            let returning = Task { await data.loadWelcomeHistory(slow) }
            try #require(await SnapshotWindow.frames(until: { log.all.contains(path) }))
            await data.loadWelcomeHistory(poll, joining: false)
            #expect(data.welcomeHistory?.foot.primary == true)
            await gate.open()
            await returning.value
            #expect(data.welcomeHistory?.foot.primary == true)
        }

        /// A read that fails has shown nothing, so the one before it still counts.
        @Test(arguments: [false, true])
        func aNewerFailureLeavesAnEarlierAnswerItsPlace(settings: Bool) async throws {
            let path = settings ? "/api/app/me/connections" : "/api/app/welcome/history"
            let gate = DemoGate([path])
            let log = RequestLog()
            let slow = AppModel(services: DemoServices.services(.signedIn, log: log, gates: [gate]))
            let failing = DemoServices.model(.signedIn, answers: [path: "{}"])
            await slow.refresh()
            await failing.refresh()
            let data = SettingsData()
            func read(_ model: AppModel) async {
                if settings { await data.loadConnectedApps(model) } else { await data.loadWelcomeHistory(model) }
            }
            let first = Task { await read(slow) }
            try #require(await SnapshotWindow.frames(until: { log.all.contains(path) }))
            await read(failing)
            #expect(settings ? data.connectedAppsFailed : data.welcomeHistoryFailure != nil)
            await gate.open()
            await first.value
            #expect(settings ? data.connectedApps != nil : data.welcomeHistory != nil)
            #expect(settings ? !data.connectedAppsFailed : data.welcomeHistoryFailure == nil)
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

        @Test(arguments: [false, true])
        func theSeriesCanBeRetriedInPlace(history: Bool) async throws {
            AccessibilityTree.enable()
            let tile = WelcomeTile.tulsaKing()
            let path = "/api/app/series/\(tile.seriesId)" + (history ? "/history" : "")
            let gate = DemoGate([path])
            let book = DemoBook()
            book[path] = "{}"
            let model = DemoServices.model(.signedIn, gates: [gate], book: book)
            await model.refresh()
            let run = WelcomeRun(at: .watching, model: model)
            let window = try SnapshotWindow.show(WelcomeCover(run: run, onClose: {}).environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { run.session.welcome != nil }))
            SnapshotFrames.frames["welcome-card-logo"] = nil
            run.cardPresenter.open(WelcomeCardOverlay(part: .watching, tile: tile))
            if history {
                let pick = try #require(await AccessibilityTree.element(in: window) { $0.hasPrefix("I’m up to") })
                try #require(pick.accessibilityActivate())
            }
            let name = history ? "welcome-card-panel" : "welcome-card-series"
            await SnapshotWindow.frames(36)
            let loading = try #require(SnapshotFrames.frames[name])
            await gate.open()
            let retry = try #require(await AccessibilityTree.element(in: window) { $0 == "Try again" })
            #expect(SnapshotFrames.frames[name] == loading)
            await gate.close()
            book[path] = history ? try WelcomeCardSwapWindowTests.longSeason() : nil
            try #require(retry.accessibilityActivate())
            await SnapshotWindow.frames(10)
            #expect(SnapshotFrames.frames[name] == loading)
            await gate.open()
            let loaded = history ? "welcome-card-tabs" : "welcome-card-logo"
            #expect(await SnapshotWindow.frames(until: { WelcomeWindow.mounted(loaded) }))
        }
    }
}
