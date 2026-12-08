@testable import tvseries
import Core
import Foundation
import SwiftUI
import Testing
import UIKit

@MainActor
struct CircleRowTests {
    private func sampleMe(circleCount: Int) throws -> SeriesMe {
        let people = (0..<circleCount).map { idx in
            """
            {"id":"u\(idx)","level":"very-high","sharedCount":12,"state":"favourite","stopped":null,"username":"friend\(idx)"}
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
        #expect(lineManySize.height <= 34)
    }
}
