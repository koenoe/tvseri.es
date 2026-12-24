import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// What Settings and the welcome ask the server, and what they make of an
/// answer that never came.
@MainActor
struct SettingsAnswersTests {
    /// Moving on to the connect step calls off the read a step ahead: that
    /// read hasn't failed, and the step has nothing to try again
    @Test func aReadCalledOffHasNotFailed() async throws {
        let path = "/api/app/welcome/history"
        let log = RequestLog()
        let model = AppModel(services: DemoServices.services(.signedIn, log: log, hanging: [path]))
        await model.refresh()
        let data = SettingsData()
        let read = Task { await data.loadWelcomeHistory(model) }
        for _ in 0..<500 where !log.all.contains(path) { try await Task.sleep(for: .milliseconds(10)) }
        #expect(log.all.contains(path), "the read never started")
        read.cancel()
        await read.value
        #expect(data.welcomeHistoryFailure == nil)
    }

    /// The saved username has its words on the phone already: only a name
    /// that was typed is asked about
    @Test func onlyATypedUsernameIsAskedAbout() async {
        let path = "/api/app/me/username-check"
        let log = RequestLog()
        let model = AppModel(services: DemoServices.services(.signedIn, log: log))
        await model.refresh()
        let checker = UsernameChecker()
        var draft = ProfileDraft(name: "Alex Example", username: "alex")
        await checker.checkDraft(draft, model: model)
        #expect(!log.all.contains(path), "an untouched form asked")
        draft.username = "alexandra"
        await checker.checkDraft(draft, model: model)
        #expect(log.all.filter { $0 == path }.count == 1)
        guard case let .checked(check) = checker.hint(for: draft) else {
            Issue.record("the typed username has no answer")
            return
        }
        #expect(check.canSave)
        #expect(check.message == "tvseri.es/u/alexandra is available · your old link stops working")
    }
}

extension WindowSuites {
    /// Where the data comes from, as its owners ask: the website's sentence,
    /// word for word (`Footer.tsx`), at the top of Acknowledgements
    @MainActor
    struct DataCreditTests {
        @Test(arguments: ["closed", "tall", "wide"])
        func acknowledgementsOpensOnTheDatasCredit(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.acknowledgements)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: pose)
            defer { window.isHidden = true }
            let find = { (label: String) in AccessibilityTree.first(in: window) { $0 == label || $0.hasPrefix(label + ",") } }
            _ = await SnapshotWindow.frames(until: { find("Inter") != nil }, limit: 300)
            _ = await SnapshotWindow.settle()
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-credit-\(poseName).png"))
            }
            let first = try #require(find("Inter"), "\(poseName): no licences")
            let credit = try #require(
                find("This app uses data from TMDB, ratings from OMDb (CC BY-NC 4.0) and streaming availability from JustWatch but is neither certified nor endorsed by them."),
                "\(poseName): nothing credits the data"
            )
            #expect(AccessibilityTree.frame(of: credit, in: window).maxY <= AccessibilityTree.frame(of: first, in: window).minY)
        }
    }
}
