import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The region card as the web lays it out (`REGION_CARD_CLASS`): on a
    /// narrow card the flag, name and Change share the first row and the line
    /// takes the card's whole width under them; beside the name and Change it
    /// ran to four lines in the Settings sheet (owner, 16 Dec). A wide card
    /// keeps the line beside.
    @MainActor
    struct RegionCardLayoutTests {
        private static let page = SettingsServices(
            countries: [],
            providers: [],
            region: .init(
                chosen: false,
                code: "GB",
                inSentence: "the United Kingdom",
                line: "Detected from your location · decides which services and release dates you see",
                name: "United Kingdom"
            ),
            selected: []
        )

        @Test(arguments: [(CGFloat(360), true), (434, true), (640, false)])
        func theLineGoesUnderTheRowOnANarrowCard(_ width: CGFloat, _ below: Bool) async throws {
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(
                RegionCard(page: Self.page, picking: .constant(false), onPick: { _ in })
                    .frame(width: width)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading),
                in: SnapshotWindow.wide
            )
            defer { window.isHidden = true }
            let drawn = await SnapshotWindow.frames(until: {
                SnapshotFrames.frames[RegionCard.lineFrame] != nil && SnapshotFrames.frames[RegionCard.changeFrame] != nil
            })
            try #require(drawn, "\(width): the card never drew")
            await SnapshotWindow.settle()

            let line = try #require(SnapshotFrames.frames[RegionCard.lineFrame])
            let change = try #require(SnapshotFrames.frames[RegionCard.changeFrame])
            if below {
                #expect(line.minY >= change.maxY, "\(width): the line sits beside Change (\(line) vs \(change))")
                #expect(line.minX < change.minX - 200, "\(width): the line doesn't take the card's width (\(line))")
            } else {
                #expect(line.minY < change.maxY, "\(width): the line dropped under Change on a wide card (\(line) vs \(change))")
            }
        }
    }
}
