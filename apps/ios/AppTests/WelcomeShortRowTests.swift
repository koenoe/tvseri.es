import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Option A (owner, 16 Dec): a step's whole set of suggestions that
    /// doesn't fill one row sits centred under the centred head, each tile
    /// still one column of the full row wide (`WelcomeShortRow`, the web's
    /// `welcomePosterGrid`); open wide, the foot's search stops at 400
    /// (`WelcomeLayout.searchMaxWidth`) and centres with Continue, at its
    /// own width, as one group under the content. Measured open wide on
    /// Watching with the demo's three suggestions and no next page.
    @MainActor
    struct WelcomeShortRowTests {
        static let title = "What are you watching?"
        /// The demo's suggestions (`DemoWelcomeData.suggestions`).
        static let tiles = [136315, 95396, 1396].map { "welcome-tile-\($0)" }
        static let foot = ["welcome-foot-search", "welcome-foot-primary"]

        @Test func aShortWholeSetCentresUnderTheHeadAtTheFullGridsTileSize() async throws {
            let (window, heading, pose) = try await showWatching(waitingFor: Self.tiles)
            defer { window.isHidden = true }
            let frames = try Self.tiles.map { try #require(SnapshotFrames.frames[$0], "no \($0)") }

            let row = frames.dropFirst().reduce(frames[0]) { $0.union($1) }
            #expect(
                abs(row.midX - heading.midX) <= 1,
                "the row's middle is at \(row.midX), the head's at \(heading.midX)"
            )
            #expect(frames.allSatisfy { abs($0.minY - frames[0].minY) <= 0.5 }, "the three tiles aren't one row: \(frames.map(\.minY))")

            // The content is as wide on both sides of the head's middle as
            // from its leading inset; each tile is one of the full row's
            // columns of it.
            let kitPose = Pose(pose.size)
            let inset = WelcomeLayout.horizontalInset(for: kitPose, kitWide: true)
            let content = 2 * (heading.midX - inset)
            let columns = WelcomeLayout.columnCount(for: kitPose, kitWide: true)
            let column = WelcomeShortRow(columns: columns, tracks: 1, spacing: kitPose.gutter).width(in: content)
            for (name, frame) in zip(Self.tiles, frames) {
                #expect(abs(frame.width - column) <= 1, "\(name) is \(frame.width) wide, a column of the full row \(column)")
            }
        }

        /// 29 Dec: two results sat centred, away from their "2 results".
        @Test func aShortSetOfResultsStartsUnderItsCount() async throws {
            let (window, _, _) = try await showWatching(waitingFor: Self.tiles)
            defer { window.isHidden = true }
            let field = try #require(window.firstTextField, "no text field in the foot")
            field.becomeFirstResponder()
            defer { window.endEditing(true) }
            // The demo answers every search with its three suggestions.
            field.insertText("bear")
            try #require(
                await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == "3 results" } != nil }, limit: 600),
                "the search never answered"
            )
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "welcome-results")
            let count = try #require(AccessibilityTree.first(in: window) { $0 == "3 results" })
            let start = AccessibilityTree.frame(of: count, in: window).minX
            let first = try #require(SnapshotFrames.frames[Self.tiles[0]])
            #expect(abs(first.minX - start) <= 1, "the first poster starts at \(first.minX), the count at \(start)")
        }

        @Test func openWideTheFootsSearchStopsAt400CentresWithContinueAndHoldsStillFocused() async throws {
            let (window, heading, _) = try await showWatching(waitingFor: Self.foot)
            defer { window.isHidden = true }
            let search = try #require(SnapshotFrames.frames[Self.foot[0]], "no search in the foot")
            let primary = try #require(SnapshotFrames.frames[Self.foot[1]], "no Continue in the foot")

            // The column has room for both, so the cap is the width.
            #expect(abs(search.width - 400) <= 0.5, "the search is \(search.width) wide, its cap 400")
            // The cap never squeezes Continue's label: its capsule keeps its
            // own width, at least its least (`WelcomePrimaryCapsule`).
            #expect(primary.width >= 124, "Continue squeezed to \(primary.width)")
            let group = search.union(primary)
            #expect(
                abs(group.midX - heading.midX) <= 1,
                "the search and Continue centre at \(group.midX), the content at \(heading.midX)"
            )

            // Focused, Cancel takes Continue's place inside its width, so
            // the field stays where it was under the finger (the keyboard may
            // lift the foot; only across does nothing move).
            let field = try #require(window.firstTextField, "no text field in the foot")
            field.becomeFirstResponder()
            defer { window.endEditing(true) }
            let cancelled = await SnapshotWindow.frames(
                until: { SnapshotFrames.isShown("welcome-foot-cancel", in: window.bounds) },
                limit: 120
            )
            try #require(cancelled, "focusing the search drew no Cancel")
            await SnapshotWindow.frames(
                untilStill: { ["welcome-foot-search", "welcome-foot-cancel"].map { SnapshotFrames.frames[$0] } },
                quiet: 20,
                limit: 300
            )
            SnapshotPNG.save(window, as: "welcome-short-row-focused")
            let focused = try #require(SnapshotFrames.frames["welcome-foot-search"], "no search once focused")
            let cancel = try #require(SnapshotFrames.frames["welcome-foot-cancel"], "no Cancel frame")
            #expect(
                abs(focused.minX - search.minX) <= 0.5 && abs(focused.width - search.width) <= 0.5,
                "focusing moved the search: \(search.minX)+\(search.width) → \(focused.minX)+\(focused.width)"
            )
            #expect(
                cancel.minX >= primary.minX - 0.5 && cancel.maxX <= primary.maxX + 0.5,
                "Cancel (\(cancel.minX)…\(cancel.maxX)) isn't inside Continue's place (\(primary.minX)…\(primary.maxX))"
            )
        }

        /// The welcome open wide on Watching, settled, with the step's head.
        private func showWatching(waitingFor names: [String]) async throws -> (UIWindow, CGRect, SnapshotWindow.Pose) {
            let pose = SnapshotWindow.wide
            SnapshotFrames.clearMounted()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: .watching, model: model), onClose: {}).environment(model),
                in: pose
            )
            // Hidden here on a failure; the caller hides it when done.
            var shown = false
            defer { if !shown { window.isHidden = true } }
            AccessibilityTree.enable()

            let drawn = await SnapshotWindow.frames(
                until: {
                    names.allSatisfy { (SnapshotFrames.mounted[$0] ?? 0) > 0 && SnapshotFrames.frames[$0] != nil }
                        && AccessibilityTree.first(in: window) { $0 == Self.title } != nil
                },
                limit: 300
            )
            try #require(drawn, "Watching never drew \(names.filter { SnapshotFrames.frames[$0] == nil })")
            await SnapshotWindow.frames(untilStill: { names.map { SnapshotFrames.frames[$0] } }, quiet: 20, limit: 300)
            await SnapshotWindow.settle()
            SnapshotPNG.save(window, as: "welcome-short-row-\(names[0])")

            let headingElement = try #require(AccessibilityTree.first(in: window) { $0 == Self.title }, "no head")
            shown = true
            return (window, AccessibilityTree.frame(of: headingElement, in: window), pose)
        }
    }
}
