import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The closed card and the wide modal clear the Duo's vertical bar only
    /// where the screen draws one (`drawsSideBar`). The welcome covers the
    /// tabs, and its series card left the bar's room empty, the grid showing
    /// through it (owner, 16 Dec); a page in a tab keeps the room.
    @MainActor
    struct OverlaySideBarTests {
        /// The window's width less the cards' 8 pt margins.
        static let margin = Spacing.s8

        /// In the welcome, closed and open wide, the card spans
        /// the window less its margins.
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func theWelcomeCardSpansTheWindow(_ pose: SnapshotWindow.Pose) async throws {
            let stage = try await WelcomeWindow(at: .watching, in: pose)
            defer { stage.hide() }
            stage.openCard(.watching, tile: .tulsaKing())
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("overlay-surface", in: stage.window.bounds) }, limit: 300), "\(pose.name): the card never showed")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["overlay-surface"] })

            let card = try #require(SnapshotFrames.frames["overlay-surface"])
            Self.expectSpans(card, window: pose.size.width, label: "\(pose.name) welcome")
        }

        /// A page that draws the bar keeps its room: the card ends 8 before
        /// it, closed and open wide. Told there's no bar, the same card spans
        /// the window less its margins.
        @Test(arguments: [true, false])
        func theCardsClearTheBarOnlyWhereItIsDrawn(drawsSideBar: Bool) async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                SnapshotFrames.clearMounted()
                SnapshotFrames.frames["overlay-surface"] = nil
                let window = try SnapshotWindow.show(Self.host(in: pose).environment(\.drawsSideBar, drawsSideBar), in: pose)
                defer { window.isHidden = true }
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("overlay-surface", in: window.bounds) }, limit: 300), "\(pose.name): the card never showed")
                await SnapshotWindow.settle()

                let card = try #require(SnapshotFrames.frames["overlay-surface"])
                if drawsSideBar {
                    let barEdge = pose.size.width - pose.bar
                    #expect(abs(card.maxX - (barEdge - Self.margin)) <= 1, "\(pose.name): the card ends at \(card.maxX), not 8 before the bar (\(barEdge))")
                } else {
                    Self.expectSpans(card, window: pose.size.width, label: "\(pose.name) no bar")
                }
            }
        }

        /// The pose's in-page overlay with a plain card: closed the fitted
        /// bottom card, open wide the modal.
        @ViewBuilder
        private static func host(in pose: SnapshotWindow.Pose) -> some View {
            if pose.name == "wide" {
                WideModalOverlay(item: 1, onClose: {}) { _ in
                    Color.gray.frame(maxWidth: .infinity, maxHeight: .infinity)
                } background: { _ in
                    Color.black
                }
            } else {
                ClosedBottomCard(
                    item: 1,
                    style: { _ in ClosedCardStyle(sizing: .fit) },
                    onClose: {},
                    header: { _ in EmptyView() },
                    content: { _, _ in Color.gray.frame(height: 240) },
                    background: { _, _ in Color.black }
                )
            }
        }

        private static func expectSpans(_ card: CGRect, window width: CGFloat, label: String) {
            #expect(abs(card.minX - margin) <= 1, "\(label): the card starts at \(card.minX), not \(margin) in")
            #expect(abs(card.maxX - (width - margin)) <= 1, "\(label): the card ends at \(card.maxX), not \(margin) before the edge (\(width))")
        }
    }
}
