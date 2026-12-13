import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A day's number sits in the same place in its cell whether the day has
    /// episodes or not (12 Dec: open wide and held tall an empty day's number
    /// was centred low in its card while a day with posters had it top-left,
    /// as the web puts it on every day).
    @MainActor
    struct CalendarDayNumberTests {
        private static func model(_ day: Int, pose: Pose, filled: Bool, inMonth: Bool, isPast: Bool, isToday: Bool, isOpen: Bool) -> ProfileCalendarDayCell.Model {
            ProfileCalendarDayCell.Model(
                iso: "2026-12-\(day)",
                dayNumber: day,
                inMonth: inMonth,
                isPast: isPast,
                isToday: isToday,
                isOpen: isOpen,
                pose: pose,
                hasTickets: filled,
                accessibilityLabel: "December \(day)",
                dotMarks: filled ? [.premiere, .episode] : [],
                posters: filled ? [.init(poster: "", title: "Slow Horses"), .init(poster: "", title: "Severance")] : [],
                allHeld: false,
                hasPremiere: filled,
                hasFinale: false,
                episodeCount: filled ? 3 : 0
            )
        }

        /// Every pose × in or out of the month × past × today × open, and
        /// one- and two-digit days: the number's frame inside its cell is the
        /// same for an empty day and a day with episodes.
        @Test func aDaysNumberSitsInTheSamePlaceEmptyOrFilled() async throws {
            var misses: [String] = []
            for (pose, window) in [(Pose.closed, SnapshotWindow.closed), (.tall, SnapshotWindow.tall), (.wide, SnapshotWindow.wide)] {
                let width: CGFloat = pose == .wide ? 112 : (pose == .tall ? 80 : 60)
                var cases: [(day: Int, inMonth: Bool, isPast: Bool, isToday: Bool, isOpen: Bool)] = []
                for day in [3, 24] {
                    for inMonth in [true, false] {
                        for isPast in [true, false] {
                            for isToday in [true, false] {
                                for isOpen in [true, false] {
                                    cases.append((day, inMonth, isPast, isToday, isOpen))
                                }
                            }
                        }
                    }
                }
                let root = VStack(spacing: 4) {
                    ForEach(Array(cases.enumerated()), id: \.offset) { index, c in
                        HStack(spacing: 4) {
                            ForEach([false, true], id: \.self) { filled in
                                ProfileCalendarDayCell(model: Self.model(c.day, pose: pose, filled: filled, inMonth: c.inMonth, isPast: c.isPast, isToday: c.isToday, isOpen: c.isOpen), onSelect: { _ in })
                                    .frame(width: width)
                                    .snapshotFramePrefix("\(index)-\(filled ? "filled" : "empty")-")
                            }
                        }
                    }
                }
                .environment(\.pose, pose)
                .environment(\.kitWide, pose == .wide)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color(.ground))
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let shown = try SnapshotWindow.show(ScrollView { root }, in: window)
                defer { shown.isHidden = true }
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames.count })
                for (index, c) in cases.enumerated() {
                    func spot(_ kind: String) -> CGRect? {
                        guard let number = SnapshotFrames.frames["\(index)-\(kind)-calendar-day-number"],
                              let cell = SnapshotFrames.frames["\(index)-\(kind)-calendar-day-cell"] else { return nil }
                        return number.offsetBy(dx: -cell.minX, dy: -cell.minY)
                    }
                    let label = "\(pose) day \(c.day) inMonth \(c.inMonth) past \(c.isPast) today \(c.isToday) open \(c.isOpen)"
                    guard let empty = spot("empty"), let filled = spot("filled") else {
                        misses.append("\(label): no number drawn")
                        continue
                    }
                    if abs(empty.minX - filled.minX) > 0.5 || abs(empty.minY - filled.minY) > 0.5 || abs(empty.height - filled.height) > 0.5 {
                        misses.append("\(label): empty \(empty) vs filled \(filled)")
                    }
                }
            }
            #expect(misses.isEmpty, "\(misses.count) misses: \(misses.prefix(6).joined(separator: "; "))")
        }
    }
}
