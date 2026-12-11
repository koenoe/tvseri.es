import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Stop watching asks first, everywhere, in the Remote's words (owner
    /// rule 7, ACTION-AUDIT KT2): the context menu's key asks through the
    /// shared dialog instead of writing straight away.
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

        @Test func theMenusStopAsksInsteadOfWriting() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            AccessibilityTree.enable()
            var asked: StopWatchingRequest?
            let keys = VStack {
                SeriesMenuKeys(seriesID: 136_315, context: .continueWatching(title: "The Bear")) { asked = $0 }
            }
            .environment(model)
            let window = try SnapshotWindow.show(keys, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Stop watching", in: window) != nil }, limit: 60), "no Stop watching key")
            let stop = try #require(AccessibilityTree.element(labelled: "Stop watching", in: window))
            _ = stop.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { asked != nil }, limit: 30), "Stop watching didn't ask")
            #expect(asked == .series(136_315, title: "The Bear"))
        }
    }
}
