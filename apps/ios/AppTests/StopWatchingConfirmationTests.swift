import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Stop watching asks first, everywhere, in the Remote's words (owner
    /// rule 7, ACTION-AUDIT KT2): the Remote, the Paused lane and the
    /// Library's bulk bar ask through the shared dialog instead of writing
    /// straight away. Long-press menus have no Stop (owner, 12 Dec).
    @MainActor
    struct StopWatchingConfirmationTests {
        @Test func oneSeriesAndSeveralAskInTheRemotesWords() {
            let one = StopWatchingRequest.series(1, title: "The Bear")
            #expect(one.question == "Stop watching The Bear?")
            #expect(one.answer == "Stop watching")
            #expect(StopWatchingRequest.series(1, title: "").question == "Stop watching this series?")
            let three = StopWatchingRequest.several([1, 2, 3])
            #expect(three.question == "Stop 3 series?")
            #expect(three.answer == "Stop 3 series")
        }

        /// The dialog itself: the question as its title, a destructive
        /// Stop watching and Cancel; only the destructive answer performs.
        @Test func theDialogAsksWithADestructiveAnswerAndCancel() async throws {
            let performed = Performed()
            let host = StopDialogHost(request: .series(1, title: "The Bear")) { performed.count += 1 }
            let window = try SnapshotWindow.show(host, in: SnapshotWindow.closed)
            defer {
                window.rootViewController?.dismiss(animated: false)
                window.isHidden = true
            }
            let alert = { Self.presented(in: window) }
            #expect(await SnapshotWindow.frames(until: { alert() != nil }, limit: 120), "no dialog presented")
            let dialog = try #require(alert())
            #expect(dialog.title == "Stop watching The Bear?")
            let stop = dialog.actions.first { $0.title == "Stop watching" }
            #expect(stop?.style == .destructive)
            #expect(dialog.actions.contains { $0.style == .cancel })
            #expect(performed.count == 0, "performed before an answer")
        }

        private static func presented(in window: UIWindow) -> UIAlertController? {
            var controller = window.rootViewController
            while let next = controller?.presentedViewController {
                if let alert = next as? UIAlertController { return alert }
                controller = next
            }
            return nil
        }
    }
}

@MainActor
private final class Performed {
    var count = 0
}

private struct StopDialogHost: View {
    @State var request: StopWatchingRequest?
    let perform: () -> Void

    var body: some View {
        Color.clear
            .stopWatchingConfirmation($request) { _ in perform() }
    }
}
