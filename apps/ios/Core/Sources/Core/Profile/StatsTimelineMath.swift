import Foundation

/// Pure calendar-week & timeline math mirroring web `showsModel.ts` + `weeks.ts`
/// (`53` visual weeks starting Monday of ISO week 1, UTC). Shared across
/// `ProfileStatsShowsGanttSection` and `ProfileStatsShowsOverviewSlider`.
public nonisolated enum StatsTimelineMath {
    public struct MonthTick: Sendable, Equatable {
        public let month: Int
        public let shortLabel: String
        public let fullLabel: String
        public let fraction: Double

        public init(month: Int, shortLabel: String, fullLabel: String, fraction: Double) {
            self.month = month
            self.shortLabel = shortLabel
            self.fullLabel = fullLabel
            self.fraction = fraction
        }
    }

    public static let weeksCount = 53
    public static let phoneWeekWidth: Double = 24
    public static let phoneTrackWidth: Double = Double(weeksCount) * phoneWeekWidth
    public static let phoneRowLimit = 16
    public static let wideRowLimit = 20
    public static let quarters = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"]

    private static let daySeconds: Double = 86_400
    private static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    private static let fullMonths = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ]

    /// Monday of ISO week 1 (`firstMondayOf(year)` in `packages/utils/src/isoWeek.ts`), UTC midnight.
    public static func firstMondayUTC(year: Int) -> Date {
        let cal = utcCalendar()
        guard let jan4 = cal.date(from: DateComponents(year: year, month: 1, day: 4)) else {
            return Date(timeIntervalSince1970: 0)
        }
        // Calendar weekday: Sun=1 ... Sat=7 -> Mon=0 ... Sun=6
        let weekday = cal.component(.weekday, from: jan4)
        let mondayOffset = (weekday + 5) % 7
        return cal.date(byAdding: .day, value: -mondayOffset, to: jan4) ?? jan4
    }

    /// Fraction `(0...1)` along the 53-week axis where each calendar month begins.
    public static func monthStarts(year: Int) -> [MonthTick] {
        let cal = utcCalendar()
        let start = firstMondayUTC(year: year).timeIntervalSince1970
        let span = Double(weeksCount) * 7 * daySeconds

        return (0..<12).map { monthIndex in
            let monthStart = cal.date(from: DateComponents(year: year, month: monthIndex + 1, day: 1))?
                .timeIntervalSince1970 ?? start
            let fraction = span > 0 ? max(0, (monthStart - start) / span) : 0
            return MonthTick(
                month: monthIndex,
                shortLabel: shortMonths[monthIndex],
                fullLabel: fullMonths[monthIndex],
                fraction: fraction
            )
        }
    }

    /// Calendar month `(0...11)` a visual week belongs to (the month of its Thursday; week 52 stays December).
    public static func monthOfWeek(_ week: Int, year: Int) -> Int {
        let cal = utcCalendar()
        let monday = firstMondayUTC(year: year).timeIntervalSince1970
        let clampedWeek = max(0, min(weeksCount - 1, week))
        let thursday = Date(timeIntervalSince1970: monday + Double(clampedWeek * 7 + 3) * daySeconds)
        let comps = cal.dateComponents([.year, .month], from: thursday)
        if (comps.year ?? year) > year {
            return 11
        }
        return max(0, min(11, (comps.month ?? 1) - 1))
    }

    /// Quarter index `(0...3)` a visual week belongs to.
    public static func quarterOfWeek(_ week: Int, year: Int) -> Int {
        min(3, max(0, monthOfWeek(week, year: year) / 3))
    }

    /// Horizontal scroll offsets (`pt`) where each quarter begins on the `1272 pt` phone track.
    public static func quarterStartsPx(year: Int) -> [Double] {
        let ticks = monthStarts(year: year)
        return [0, 3, 6, 9].map { monthIndex in
            monthIndex == 0 ? 0 : ticks[monthIndex].fraction * phoneTrackWidth
        }
    }

    /// Initial quarter when opening the year's timeline: current quarter for live years, Q1 for past years.
    public static func openingQuarter(year: Int, isCurrentYear: Bool, currentWeekIndex: Int?) -> Int {
        guard isCurrentYear, let currentWeekIndex, currentWeekIndex >= 0 else {
            return 0
        }
        return quarterOfWeek(currentWeekIndex, year: year)
    }

    /// Nearest quarter start clamped to `maxScroll` (ties go to the later quarter, matching `showsModel.ts`).
    public static func activeQuarter(scrollX: Double, startsPx: [Double], maxScroll: Double) -> Int {
        guard !startsPx.isEmpty else { return 0 }
        var best = 0
        for (index, start) in startsPx.enumerated() {
            let clamped = min(start, maxScroll)
            let bestClamped = min(startsPx[best], maxScroll)
            if abs(scrollX - clamped) <= abs(scrollX - bestClamped) {
                best = index
            }
        }
        return best
    }

    /// Distance from the zoom window's leading edge where a press holds it (centres when outside).
    public static func grabOffset(pointerX: Double, windowLeft: Double, windowWidth: Double) -> Double {
        if pointerX >= windowLeft && pointerX <= windowLeft + windowWidth {
            return pointerX - windowLeft
        }
        return windowWidth / 2
    }

    /// Target horizontal scroll offset (`0...maxScroll`) putting the zoom window's left edge at `left`.
    public static func scrollForWindow(left: Double, overviewWidth: Double, maxScroll: Double) -> Double {
        guard overviewWidth > 0 else { return 0 }
        return min(max((left * phoneTrackWidth) / overviewWidth, 0), maxScroll)
    }

    /// Matches web `buildTimeline` + `rowsToShow` (`showsModel.ts`):
    /// ranks every series by `totalMinutes` descending (tie-break `orderIndex`),
    /// filters to `rank < cap` when capped (16 phone, 20 desktop), and orders the
    /// result by `orderIndex` (watched order) or `rank` (most hours).
    public static func visibleRows(
        from items: [ProfileStats.ShowRow],
        sortByHours: Bool,
        cap: Int?
    ) -> [ProfileStats.ShowRow] {
        let byHours = items.enumerated().sorted { lhs, rhs in
            if lhs.element.totalMinutes != rhs.element.totalMinutes {
                return lhs.element.totalMinutes > rhs.element.totalMinutes
            }
            return lhs.element.orderIndex < rhs.element.orderIndex
        }
        var rankByOffset: [Int: Int] = [:]
        rankByOffset.reserveCapacity(items.count)
        for (rank, entry) in byHours.enumerated() {
            rankByOffset[entry.offset] = rank
        }
        let filtered = items.enumerated().filter { offset, _ in
            guard let cap else { return true }
            return (rankByOffset[offset] ?? offset) < cap
        }
        if sortByHours {
            return filtered
                .sorted { (rankByOffset[$0.offset] ?? $0.offset) < (rankByOffset[$1.offset] ?? $1.offset) }
                .map(\.element)
        }
        return filtered
            .sorted { $0.element.orderIndex < $1.element.orderIndex }
            .map(\.element)
    }

    /// Short month range (`"Mar"` or `"Jan – Mar"`) shown when a row's span sits off-screen.
    /// `lastWeek` from the API is exclusive (`end`, matching `showsModel.ts`).
    public static func monthSpan(firstWeek: Int, lastWeek: Int, year: Int) -> String {
        let clampedStart = max(0, min(weeksCount - 1, firstWeek))
        let lastInclusive = max(clampedStart, min(weeksCount - 1, lastWeek - 1))
        let first = shortMonths[monthOfWeek(clampedStart, year: year)]
        let last = shortMonths[monthOfWeek(lastInclusive, year: year)]
        return first == last ? first : "\(first) – \(last)"
    }

    /// The weeks the phone scroller shows and whether its ends fade, from its
    /// offset: what the pinned overlay and VoiceOver's months draw. It
    /// changes only when a week edge or an end crosses the viewport, so a
    /// view reading it redraws a few times a sweep, not every scroll frame.
    public struct PhoneWindow: Sendable, Equatable {
        /// The first week in view, even partly.
        public let firstWeek: Int
        /// The week after the last one in view.
        public let endWeek: Int
        /// Scrolled off the start, so the leading edge fades.
        public let fadesLeading: Bool
        /// Short of the end, so the trailing edge fades.
        public let fadesTrailing: Bool

        public init(offsetX: Double, viewportWidth: Double, maxScroll: Double) {
            firstWeek = Int(floor(offsetX / phoneWeekWidth))
            endWeek = Int(ceil((offsetX + viewportWidth) / phoneWeekWidth))
            fadesLeading = offsetX > 1
            fadesTrailing = offsetX < maxScroll - 1
        }

        /// The viewport starts at or past `week`'s start: a span ending
        /// there sits off to the left.
        public func hasPassed(week: Int) -> Bool {
            firstWeek >= week
        }

        /// The viewport ends at or before `week`'s start: a span starting
        /// there sits off to the right.
        public func isBefore(week: Int) -> Bool {
            endWeek <= week
        }
    }

    /// Full month span in view (`"October to December"` or `"March"`) for VoiceOver announcements.
    public static func monthsInView(fromWeek: Double, toWeek: Double, year: Int) -> String {
        let lastWeek = Int(min(max(fromWeek, ceil(toWeek) - 1), Double(weeksCount - 1)))
        let first = fullMonths[monthOfWeek(Int(floor(fromWeek)), year: year)]
        let last = fullMonths[monthOfWeek(lastWeek, year: year)]
        return first == last ? first : "\(first) to \(last)"
    }

    /// `monthsInView` for the phone scroller's window.
    public static func monthsInView(_ window: PhoneWindow, year: Int) -> String {
        monthsInView(fromWeek: Double(window.firstWeek), toWeek: Double(window.endWeek), year: year)
    }

    private static func utcCalendar() -> Calendar {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = .gmt
        return cal
    }
}
