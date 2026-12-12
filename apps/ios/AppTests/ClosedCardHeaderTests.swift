import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A medium-height card whose content is taller than the card keeps
    /// its header at the card's top and lets the content run off the foot:
    /// centred, the tall content pushed the header (Close, the day's title)
    /// above the card's edge, where the clip cut it off (9 Dec, a calendar
    /// day with eight tickets).
    @MainActor
    struct ClosedCardHeaderTests {
        @Test func tallContentLeavesTheHeaderAtTheCardsTop() async throws {
            let pose = SnapshotWindow.closed
            let root = ClosedBottomCard(
                item: 1,
                style: { _ in ClosedCardStyle(sizing: .expandable) },
                onClose: {},
                header: { _ in
                    Color.red.frame(height: 56).recordsSnapshotFrame("card-header")
                },
                content: { _, _ in
                    Color.blue.frame(height: 1200)
                },
                background: { _, _ in Color.black }
            )
            .recordsSnapshotFrame("card-space")

            let frames = try await FrameParity.frames(of: root, in: pose, settle: .milliseconds(600))
            let header = try #require(frames["card-header"])
            let space = try #require(frames["card-space"])
            let mediumHeight = max(280, space.height * 0.52)
            // The card's foot is 8 pt above the bottom; its top is the
            // medium height above that, plus the grabber over the header.
            let cardTop = space.maxY - Spacing.s8 - mediumHeight
            #expect(header.minY >= cardTop - 0.5, "Header at \(header.minY), above the card's top \(cardTop)")
            #expect(header.minY < cardTop + 40, "Header at \(header.minY), not at the card's top \(cardTop)")
        }
    }
}
