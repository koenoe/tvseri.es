import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// I'm up to…'s season: Up next's from the first frame when the page
    /// already holds the history, and the viewer's own once they pick one.
    @MainActor
    struct UpToSeasonTests {
        private static let theBear = 136_315

        @Test func thePickedSeasonOutlivesTheHistorysAnswer() async throws {
            AccessibilityTree.enable()
            let path = "/api/app/series/\(Self.theBear)/history"
            let gate = DemoGate([path])
            let model = DemoServices.model(.signedIn, gates: [gate])
            await model.refresh()
            func decoded<Value: Decodable>(_ answer: String) throws -> Value {
                try JSONDecoder().decode(Value.self, from: Data(DemoContract.answer(answer).utf8))
            }
            let me: SeriesMe = try decoded("series-me/partway")
            model.seriesStore.seed(Self.theBear, me: me, history: try decoded("series-history/partway"))
            let next = try #require(me.nextUp?.seasonNumber)
            try #require(next > 2)

            let page = SeriesPage(id: Self.theBear, region: "US", model: model)
            let form = ScrollView {
                UpToPanelBody(page: page, series: .placeholder, toast: ToastCenter()) {}
            }
            let window = try SnapshotWindow.show(form.environment(model), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            // A set: the walk meets an element through its view and its container
            let picked = {
                Set(AccessibilityTree.elements(in: window) { $0.hasPrefix("Season ") }
                    .filter { $0.accessibilityTraits.contains(.selected) }
                    .compactMap(\.accessibilityLabel))
            }

            #expect(await SnapshotWindow.frames(until: { !picked().isEmpty }), "no season is on show")
            #expect(picked() == ["Season \(next)"], "it opened on \(picked()), Up next is in Season \(next)")
            _ = AccessibilityTree.element(labelled: "Season 2", in: window)?.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { picked() == ["Season 2"] }), "the tab didn't take the press: \(picked())")
            await gate.open()
            await SnapshotWindow.settle()
            #expect(picked() == ["Season 2"], "the answer moved the viewer to \(picked())")
        }
    }
}
