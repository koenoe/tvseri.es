import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The year in series' phone scroller across a fold (DESIGN.md, One view
    /// tree across poses: scroll positions survive folding). Open wide draws
    /// the 12-month chart instead, so the scroller is a new view when the
    /// phone pose comes back.
    @MainActor
    struct StatsGanttFoldTests {
        @Test func thePhoneScrollerComesBackWhereItWas() async throws {
            let stats = try JSONDecoder().decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
            let shows = try #require(stats.shows)
            let root = ScrollView {
                ProfileStatsShowsGanttSection(
                    shows: shows,
                    year: stats.year,
                    isCurrentYear: stats.isCurrentYear,
                    currentWeekIndex: stats.glance?.currentWeekIndex
                )
                .padding(.horizontal, Spacing.page)
            }
            .environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1))

            let scroller = try #require(Self.track(in: window), "no phone scroller")
            let quarter = StatsTimelineMath.openingQuarter(
                year: stats.year,
                isCurrentYear: stats.isCurrentYear,
                currentWeekIndex: stats.glance?.currentWeekIndex
            )
            let maxScroll = StatsTimelineMath.phoneTrackWidth - scroller.bounds.width
            let opening = min(StatsTimelineMath.quarterStartsPx(year: stats.year)[quarter], maxScroll)
            #expect(abs(scroller.contentOffset.x - opening) < 1, "opened at \(scroller.contentOffset.x), not the quarter's \(opening)")

            // Where it opened, at the track's far end: a widening viewport
            // must not pull it in on the way out.
            let atOpening = try await Self.foldAndUnfold(window)
            #expect(abs(atOpening.contentOffset.x - opening) < 1, "the scroller came back at \(atOpening.contentOffset.x), not the opening \(opening)")

            // Mid-quarter, nearer another quarter's start: the quarter switch
            // follows, the scroller stays where it was put.
            let target: CGFloat = 300
            atOpening.setContentOffset(CGPoint(x: target, y: 0), animated: false)
            try await Task.sleep(for: .milliseconds(800))
            #expect(abs(atOpening.contentOffset.x - target) < 1, "moved on to \(atOpening.contentOffset.x)")

            let back = try await Self.foldAndUnfold(window)
            #expect(abs(back.contentOffset.x - target) < 1, "the scroller came back at \(back.contentOffset.x), not \(target)")
        }

        /// Opens the window wide, where the 12-month chart replaces the
        /// scroller, and folds it closed again: the scroller that comes back.
        private static func foldAndUnfold(_ window: UIWindow) async throws -> UIScrollView {
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .seconds(1))
            #expect(track(in: window) == nil, "open wide still draws the phone scroller")

            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.layoutIfNeeded()
            try await Task.sleep(for: .seconds(1))
            return try #require(track(in: window), "no phone scroller after folding back")
        }

        /// The horizontal scroller as wide as the 53-week track.
        private static func track(in view: UIView) -> UIScrollView? {
            var stack = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView,
                   abs(scroll.contentSize.width - StatsTimelineMath.phoneTrackWidth) < 2 {
                    return scroll
                }
                stack.append(contentsOf: next.subviews)
            }
            return nil
        }
    }
}
