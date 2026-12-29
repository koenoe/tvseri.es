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

        @Test(arguments: [DynamicTypeSize.large, .accessibility3])
        func theGridCountsMeasuredRows(_ size: DynamicTypeSize) {
            func height(_ view: some View) -> CGFloat {
                let host = UIHostingController(rootView: view.dynamicTypeSize(size))
                host.safeAreaRegions = []
                return host.sizeThatFits(in: CGSize(width: 400, height: 900)).height
            }
            let chip = Text(verbatim: "E01").font(.body)
            let row = height(LazyVGrid(columns: [GridItem(.adaptive(minimum: 60), spacing: 8)]) { chip })
            func grid(_ count: Int) -> CGFloat {
                height(ChipGrid(count: count, visibleRows: 3) { chip } content: {
                    ForEach(0..<count, id: \.self) { _ in chip }
                })
            }
            #expect(abs(grid(5) - row) < 1)
            #expect(abs(grid(10) - (row * 2 + 8)) < 1)
            #expect(abs(grid(15) - (row * 3 + 16)) < 1)
            #expect(abs(grid(90) - (row * 3 + 28)) < 1)
        }

        @Test(arguments: [false, true])
        func showsOpeningEpisodeAndLeavesLaterPicksAlone(upNext: Bool) async throws {
            AccessibilityTree.enable()
            let data = try WelcomeCardSwapWindowTests.longSeason()
            let model = DemoServices.model(.signedIn, answers: ["/api/app/series/\(Self.theBear)/history": data])
            await model.refresh()
            let opening = Episode.Ref(seasonNumber: 2, episodeNumber: 24)
            var me = try JSONDecoder().decode(SeriesMe.self, from: Data(DemoContract.answer("series-me/partway").utf8))
            if upNext { me.nextUp = opening }
            let history = try JSONDecoder().decode(SeriesHistory.self, from: Data(data.utf8))
            model.seriesStore.seed(Self.theBear, me: me, history: history)
            let page = SeriesPage(id: Self.theBear, region: "US", model: model)
            let form = ScrollView {
                UpToPanelBody(page: page, series: .placeholder, initialTarget: upNext ? nil : opening, toast: ToastCenter()) {}
            }
            .frame(width: 400)
            let window = try SnapshotWindow.show(form.environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(24)
            let grid = try #require(SnapshotFrames.frames["up-to-grid"])
            let scroll = try #require(window.descendants(UIScrollView.self).first { abs($0.bounds.height - grid.height) < 1 })
            let start = scroll.contentOffset.y
            let chip = try #require(AccessibilityTree.elements(in: window) { $0.hasPrefix("Up to S02E24") }.first { $0.accessibilityTraits.contains(.button) })
            let frame = AccessibilityTree.frame(of: chip, in: window)
            let viewport = scroll.convert(scroll.bounds, to: window)
            #expect(start > 1 && frame.minY >= viewport.minY - 1 && frame.maxY <= viewport.maxY + 1, "\(frame) inside \(viewport)")
            let other = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("Up to S02E17") })
            try #require(other.accessibilityActivate())
            await SnapshotWindow.frames(24)
            #expect(abs(scroll.contentOffset.y - start) < 1)
        }

        @Test func theWidePickerKeepsTheTallestSeason() async throws {
            AccessibilityTree.enable()
            let data = try WelcomeCardSwapWindowTests.longSeason()
            let model = DemoServices.model(.signedIn, answers: ["/api/app/series/\(Self.theBear)/history": data])
            await model.refresh()
            let page = SeriesPage(id: Self.theBear, region: "US", model: model)
            let form = ScrollView {
                UpToPanelBody(page: page, series: .placeholder, showQuestionHeading: true, toast: ToastCenter()) {}
            }
            .frame(width: 400)
            let window = try SnapshotWindow.show(form.environment(model), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { WelcomeWindow.mounted("fitted-last") }))
            await SnapshotWindow.frames(15)
            let short = try #require(SnapshotFrames.frames["fitted-last"]).maxY
            for label in ["Season 2", "Season 1"] {
                let tab = try #require(AccessibilityTree.element(labelled: label, in: window))
                try #require(tab.accessibilityActivate())
                await SnapshotWindow.frames(24)
                let foot = try #require(SnapshotFrames.frames["fitted-last"]).maxY
                #expect(abs(foot - short) < 1)
            }
        }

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
