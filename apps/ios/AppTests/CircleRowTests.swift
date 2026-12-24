@testable import tvseries
import Core
import Foundation
import SwiftUI
import Testing
import UIKit

extension WindowSuites {
    @MainActor
    struct CircleRowTests {
        private func sampleMe(circleCount: Int, firstName: String = "friend0") throws -> SeriesMe {
            let people = (0..<circleCount).map { idx in
                """
                {"id":"u\(idx)","level":"very-high","sharedCount":12,"sharedLine":"12 shared series","state":"favourite","stopped":null,"username":"\(idx == 0 ? firstName : "friend\(idx)")"}
                """
            }.joined(separator: ",")
            let json = Data(#"""
            {"airedCount":10,"allWatched":false,"askFirstTracking":false,"circle":[\#(people)],"lists":{"favourite":false,"watchlist":false},"neverAskBefore":false,"nextUp":null,"progress":{"aired":100,"airing":false,"facts":[],"label":"0% watched","percent":"0%","runs":[],"share":0},"provider":null,"remote":{"next":{"disabled":false,"episode":null,"estimate":null,"label":"Watched next episode","meta":"","still":""},"snooze":{"disabled":true,"label":"Snooze","latched":false,"meta":"","snoozedUntil":null},"stop":{"disabled":true,"label":"Stopped watching","latched":false,"meta":""},"wait":null},"season":1,"seasons":[],"started":false,"watchedCount":0}
            """#.utf8)
            return try JSONDecoder().decode(SeriesMe.self, from: json)
        }

        @Test func circleRowHugsTextHeightWithoutDead44ptLayoutSpace() throws {
            let oneMe = try sampleMe(circleCount: 1)
            let lineSingleVC = UIHostingController(
                rootView: CircleRow(me: oneMe, variant: .line, onOpenCircle: {})
                    .environment(\.kitWide, false)
            )
            let lineSingleSize = lineSingleVC.sizeThatFits(in: CGSize(width: 390, height: 200))
            #expect(lineSingleSize.height <= 24)

            let cardSingleVC = UIHostingController(
                rootView: CircleRow(me: oneMe, variant: .card, onOpenCircle: {})
                    .environment(\.kitWide, false)
            )
            let cardSingleSize = cardSingleVC.sizeThatFits(in: CGSize(width: 390, height: 200))
            #expect(cardSingleSize.height <= 26)

            let manyMe = try sampleMe(circleCount: 4)
            let lineManyVC = UIHostingController(
                rootView: CircleRow(me: manyMe, variant: .line, onOpenCircle: {})
                    .environment(\.kitWide, false)
            )
            let lineManySize = lineManyVC.sizeThatFits(in: CGSize(width: 390, height: 200))
            // The "+N" pill reaches into the hero's gaps: the row is its text line.
            #expect(lineManySize.height <= 24)
        }

        /// The reserved line (`CircleRowHint`) is the row's exact box: one
        /// person named, and four with the "+N" pill, phone and open wide.
        @Test(arguments: [(1, false), (4, false), (1, true), (4, true)])
        func theReservedLineIsTheRowsHeight(_ people: Int, _ wide: Bool) throws {
            let me = try sampleMe(circleCount: people)
            let row = CircleRowHint.Row(people: people, taste: people)
            let real = height(of: CircleRow(me: me, variant: .line, onOpenCircle: {}), wide: wide)
            let ghost = height(of: CircleLineGhost(row: row, maxNamed: wide ? 2 : 1, showing: true), wide: wide)
            #expect(abs(real - ghost) <= 2, "\(people) people, wide \(wide): ghost \(ghost) vs real \(real)")
        }

        /// A name is never cut for the count (owner, 11 Dec): in the Seen-before
        /// card on a Duo held closed (280 pt, the owner's screenshot) "+N in
        /// your circle" gives way and the name is whole; with room, it stays.
        @Test(arguments: [(280, false), (390, true)])
        func aNarrowCardKeepsTheWholeNameAndDropsTheCount(_ width: CGFloat, _ countShows: Bool) async throws {
            let me = try sampleMe(circleCount: 3, firstName: "dmbhaggis")
            SnapshotFrames.clearMounted()
            let view = CircleRow(me: me, variant: .card, onOpenCircle: {})
                .frame(width: width)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color(.ground))
                .environment(\.kitWide, false)
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("series-circle-name", in: window.bounds) }, limit: 200), "no name")
            await SnapshotWindow.frames(10)
            let drawn = try #require(SnapshotFrames.frames["series-circle-name"])
            let whole = UIHostingController(rootView: Text("dmbhaggis").kitFont(.meta, weight: .semibold).fixedSize())
                .sizeThatFits(in: CGSize(width: 1000, height: 100)).width
            #expect(drawn.width >= whole - 0.5, "at \(width): name drawn \(drawn.width), whole \(whole)")
            if countShows {
                #expect((SnapshotFrames.mounted["series-circle-rest"] ?? 0) > 0, "at \(width) the count is gone though it fits")
            }
        }

        private func height(of view: some View, wide: Bool) -> CGFloat {
            let host = UIHostingController(rootView: view.environment(\.kitWide, wide))
            return host.sizeThatFits(in: CGSize(width: wide ? 730 : 390, height: 200)).height
        }
    }
}
