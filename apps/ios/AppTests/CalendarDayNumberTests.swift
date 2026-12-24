import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A day's number sits in the same place in its cell whether the day has
    /// episodes or not (12 Dec: with posters an empty day's number
    /// was centred low in its card while a day with posters had it top-left,
    /// as the web puts it on every day).
    @MainActor
    struct CalendarDayNumberTests {
        private static func model(_ day: Int, showsPosters: Bool, filled: Bool, inMonth: Bool, isPast: Bool, isToday: Bool, isOpen: Bool) -> ProfileCalendarDayCell.Model {
            ProfileCalendarDayCell.Model(
                iso: "2026-12-\(day)",
                dayNumber: day,
                inMonth: inMonth,
                isPast: isPast,
                isToday: isToday,
                isOpen: isOpen,
                showsPosters: showsPosters,
                summary: filled ? .init(
                    accessibilityLabel: "December \(day)",
                    dotMarks: [.premiere, .episode],
                    posters: [.init(poster: "", title: "Slow Horses"), .init(poster: "", title: "Severance")],
                    allHeld: false,
                    hasPremiere: true,
                    hasFinale: false,
                    episodeCount: 3
                ) : nil
            )
        }

        /// Both forms × in or out of the month × past × today × open, and
        /// one- and two-digit days: the number's frame inside its cell is the
        /// same for an empty day and a day with episodes.
        @Test func aDaysNumberSitsInTheSamePlaceEmptyOrFilled() async throws {
            var misses: [String] = []
            for showsPosters in [false, true] {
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
                                ProfileCalendarDayCell(model: Self.model(c.day, showsPosters: showsPosters, filled: filled, inMonth: c.inMonth, isPast: c.isPast, isToday: c.isToday, isOpen: c.isOpen), onSelect: { _ in })
                                    .frame(width: showsPosters ? 112 : 60)
                                    .snapshotFramePrefix("\(index)-\(filled ? "filled" : "empty")-")
                            }
                        }
                    }
                }
                .environment(\.kitWide, showsPosters)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color(.ground))
                SnapshotFrames.clearMounted()
                let shown = try SnapshotWindow.show(ScrollView { root }, in: showsPosters ? SnapshotWindow.wide : SnapshotWindow.closed)
                defer { shown.isHidden = true }
                await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames.count })
                for (index, c) in cases.enumerated() {
                    func spot(_ kind: String) -> CGRect? {
                        guard let number = SnapshotFrames.frames["\(index)-\(kind)-calendar-day-number"],
                              let cell = SnapshotFrames.frames["\(index)-\(kind)-calendar-day-cell"] else { return nil }
                        return number.offsetBy(dx: -cell.minX, dy: -cell.minY)
                    }
                    let label = "\(showsPosters ? "posters" : "dots") day \(c.day) inMonth \(c.inMonth) past \(c.isPast) today \(c.isToday) open \(c.isOpen)"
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

        /// A day's skeleton posters, the lead and the ones fanned behind it,
        /// are ghosts alike: nothing in the day is darker than its own card
        /// (11 Dec: shaded and dimmed behind the lead, darker than the rest).
        /// The real ones are: the check can fail.
        @Test(arguments: [true, false])
        func aDaysSkeletonPostersAreNotShaded(_ ghost: Bool) async throws {
            let day = ProfileCalendarDayCell(
                model: .init(
                    iso: "2026-12-10", dayNumber: 10, inMonth: true, isPast: false, isToday: false, isOpen: false, showsPosters: true,
                    summary: .init(
                        accessibilityLabel: "", dotMarks: [], posters: Array(repeating: .init(poster: "", title: "The Bear"), count: 3),
                        allHeld: false, hasPremiere: false, hasFinale: false, episodeCount: 1
                    )
                )
            ) { _ in }
            .frame(width: 112)
            .redacted(reason: ghost ? .placeholder : [])
            // In a window: the cell holds a UIKit probe, which an
            // `ImageRenderer` draws as its yellow stand-in.
            let window = try SnapshotWindow.show(day, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.settle())
            let cell = try #require(SnapshotFrames.frames["calendar-day-cell"])
            let pixels = try Pixels(SnapshotWindow.draw(window))
            func green(_ x: CGFloat, _ y: CGFloat) -> Int {
                pixels[Int((cell.minX + x) * pixels.scale), Int((cell.minY + y) * pixels.scale)].g
            }
            // Inside the card's round corners; its top trailing one holds nothing.
            let card = green(cell.width - 14, 10)
            let darkest = try #require(stride(from: 8, to: cell.height - 8, by: 1).flatMap { y in
                stride(from: 12, to: cell.width - 12, by: 1).map { x in green(x, y) }
            }.min())
            if ghost {
                #expect(darkest >= card - 1, "a ghost poster drew \(darkest) on a card of \(card)")
            } else {
                #expect(darkest < card - 4, "the posters drew \(darkest) on a card of \(card)")
            }
        }
    }
}
