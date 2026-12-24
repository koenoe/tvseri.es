import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The welcome in a test window, open at `part`, its answer landed and the
/// step at rest.
@MainActor
struct WelcomeWindow {
    let window: UIWindow
    let run: WelcomeRun

    /// Every request the app sent.
    let log = RequestLog()

    /// - Parameter still: holds the card's page swap at this point.
    init(at part: SetupPart?, in pose: SnapshotWindow.Pose, still: Double? = nil, gates: [DemoGate] = [], answers: [String: String] = [:]) async throws {
        AccessibilityTree.enable()
        let model = AppModel(services: DemoServices.services(.signedIn, log: log, gates: gates, answers: answers))
        await model.refresh()
        let run = WelcomeRun(at: part, model: model)
        self.run = run
        window = try SnapshotWindow.show(
            WelcomeCover(run: run, onClose: {})
                .environment(\.welcomeCardSwapStill, still)
                .environment(model),
            in: pose
        )
        #expect(await SnapshotWindow.frames(until: { run.session.welcome != nil }, limit: 600), "\(pose.name): the welcome never loaded")
        await SnapshotWindow.settle()
    }

    /// Opens the series card on `tile`, with nothing recorded of it yet.
    func openCard(_ part: SetupPart, tile: WelcomeTile) {
        SnapshotFrames.clearMounted()
        SnapshotFrames.frames = SnapshotFrames.frames.filter { !$0.key.hasPrefix("welcome-card") && $0.key != "overlay-surface" }
        run.cardPresenter.open(WelcomeCardOverlay(part: part, tile: tile))
    }

    /// Until the card's watch history, which its first page never shows, is
    /// in: asked for, answered at once by the demo, and the card at rest.
    func historyLanded() async {
        let asked = await SnapshotWindow.frames(until: { log.all.contains { $0.contains("/series/") && $0.contains("/history") } }, limit: 600)
        #expect(asked, "the card never asked for the history")
        await SnapshotWindow.settle()
    }

    func hide() {
        window.rootViewController?.dismiss(animated: false)
        window.isHidden = true
    }

    static func mounted(_ name: String) -> Bool {
        (SnapshotFrames.mounted[name] ?? 0) > 0
    }

    /// The control labelled so inside `page`: the cover's own controls,
    /// under the card, can share a label.
    func control(on page: String, where matches: @escaping (String) -> Bool) async -> NSObject? {
        var found: NSObject?
        await SnapshotWindow.frames(until: {
            guard let area = SnapshotFrames.frames[page] else { return false }
            found = AccessibilityTree.elements(in: window, where: matches).first {
                AccessibilityTree.frame(of: $0, in: window).intersects(area)
            }
            return found != nil
        }, limit: 300)
        return found
    }
}

extension WelcomeTile {
    static func tulsaKing(seasons: Int? = nil) -> WelcomeTile {
        WelcomeTile(
            backdropColor: "#1c2223",
            poster: nil,
            premiere: nil,
            seasons: seasons,
            seriesId: 153_312,
            state: nil,
            subline: "Paramount+",
            title: "Tulsa King"
        )
    }
}

extension AppSetup {
    /// Finish setting up as the server words it for a new member, the art
    /// naming `services`.
    static func atServices(_ services: [Preview.Service] = []) throws -> AppSetup {
        try fixture(services) { _ in }
    }

    /// The same with only the history left. The contract holds the first
    /// part's words alone; these are the server's for the last.
    static func atHistory(_ services: [Preview.Service] = []) throws -> AppSetup {
        try fixture(services) { setup in
            setup["bars"] = ["services", "watching", "watched", "username", "history"].map { ["done": $0 != "history", "part": $0] }
            setup["doneCount"] = 4
            setup["count"] = "4 of 5 done"
            setup["next"] = "history"
            setup["heading"] = "Bring in your watch history"
            setup["body"] = "Connect a service and every episode you’ve watched there comes in with its date, then each new one as you watch."
            setup["action"] = "Connect a service"
            setup["line"] = "Your history next · 4 of 5 done"
        }
    }

    private static func fixture(_ services: [Preview.Service], _ change: (inout [String: Any]) -> Void) throws -> AppSetup {
        let answer = DemoContract.answer("welcome/new-member") { welcome in
            guard var setup = welcome["setup"] as? [String: Any] else { return }
            change(&setup)
            welcome["setup"] = setup
        }
        var setup = try #require(try JSONDecoder().decode(Welcome.self, from: Data(answer.utf8)).setup)
        setup.preview.services = services
        return setup
    }
}
