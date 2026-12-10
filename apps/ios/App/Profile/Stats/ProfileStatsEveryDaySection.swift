import Core
import SwiftUI

/// Web `EveryDay` (`everyday/`): `ProfileLaneCard("Every day", dotColor: .white, count: activeDays)`
/// with `< md` **3×4** (Closed) / **4×3** (Tall) 12 mini-months + 2 stacked facts, and
/// `>= md` **53-week GitHub heatmap** (`Mon/Wed/Fri/Sun`, `Less`..`More` swatches, 5 white steps).
struct ProfileStatsEveryDaySection: View {
    let everyDay: ProfileStats.EveryDay
    let year: Int

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction
    @State private var preparedCache: EveryDayPrepared?

    private static let stepAlphas: [Double] = [0.045, 0.14, 0.26, 0.46, 0.82]
    private static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    var body: some View {
        let prepared = resolvedPrepared

        ProfileLaneCard(
            title: "Every day",
            dotColor: .white,
            hollow: false,
            count: everyDay.activeDays,
            headerTrailing: {
                if kitWide {
                    legendView
                }
            },
            content: {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    if kitWide {
                        yearHeatmap(prepared: prepared)
                        wideFacts
                    } else {
                        phoneMiniMonths(prepared: prepared)
                        phoneFacts
                    }
                }
            }
        )
        .onAppear {
            syncPreparedIfNeeded()
        }
        .onChange(of: everyDay) { _, _ in
            syncPreparedIfNeeded()
        }
        .onChange(of: year) { _, _ in
            syncPreparedIfNeeded()
        }
    }

    private var resolvedPrepared: EveryDayPrepared {
        if let preparedCache, preparedCache.year == year, preparedCache.everyDay == everyDay {
            return preparedCache
        }
        return EveryDayPrepared(everyDay: everyDay, year: year)
    }

    private func syncPreparedIfNeeded() {
        if preparedCache?.year != year || preparedCache?.everyDay != everyDay {
            preparedCache = EveryDayPrepared(everyDay: everyDay, year: year)
        }
    }

    private var legendView: some View {
        HStack(spacing: 3) {
            Text("Less")
            ForEach(Self.stepAlphas, id: \.self) { alpha in
                RoundedRectangle(cornerRadius: 3)
                    .fill(.white.opacity(alpha))
                    .frame(width: 10, height: 10)
            }
            Text("More")
        }
        .kitFont(.caption)
        .foregroundStyle(.white.opacity(0.6))
    }

    private func phoneMiniMonths(prepared: EveryDayPrepared) -> some View {
        let colCount = pose == .closed ? 3 : 4
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s12, alignment: .top), count: colCount)

        return LazyVGrid(columns: columns, spacing: Spacing.s16) {
            ForEach(prepared.months, id: \.monthIndex) { monthData in
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Text(Self.shortMonths[monthData.monthIndex])
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))

                    miniMonthCanvas(monthData: monthData)
                        .recordsSnapshotFrame("chart-every-day-\(monthData.monthIndex)")
                        .frame(height: pose == .closed ? 74 : 88)
                }
            }
        }
    }

    private func miniMonthCanvas(monthData: MonthGridData) -> some View {
        let ghost = redaction.drawsStatsGhost
        return Canvas { context, size in
            let cols: CGFloat = 7
            let rows: CGFloat = 6
            let gap: CGFloat = 2
            let cell = min((size.width - gap * (cols - 1)) / cols, (size.height - gap * (rows - 1)) / rows)
            var paths = [Path](repeating: Path(), count: 5)
            let corner = CGSize(width: 2.5, height: 2.5)

            for index in 0..<monthData.daysInMonth {
                let slot = monthData.firstWeekday + index
                let col = slot % 7
                let row = slot / 7
                let step = monthData.steps[index]
                let rect = CGRect(
                    x: CGFloat(col) * (cell + gap),
                    y: CGFloat(row) * (cell + gap),
                    width: cell,
                    height: cell
                )
                paths[step].addRoundedRect(in: rect, cornerSize: corner)
            }

            // Loading: every day the ghost fill, no day lit.
            for step in 0..<5 where !paths[step].isEmpty {
                context.fill(paths[step], with: .color(ghost ? StatsGhost.fill : .white.opacity(Self.stepAlphas[step])))
            }
        }
    }

    private func yearHeatmap(prepared: EveryDayPrepared) -> some View {
        let weeks = prepared.weeksCount
        let firstOffset = prepared.firstYearOffset
        let yearSteps = prepared.yearSteps
        let ghost = redaction.drawsStatsGhost

        return HStack(alignment: .top, spacing: 10) {
            VStack(alignment: .trailing, spacing: 0) {
                Spacer().frame(height: 18)
                ForEach(["Mon", "", "Wed", "", "Fri", "", "Sun"].indices, id: \.self) { rowIdx in
                    let label = ["Mon", "", "Wed", "", "Fri", "", "Sun"][rowIdx]
                    Text(label)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(height: 14, alignment: .trailing)
                }
            }
            .frame(width: 28)

            VStack(alignment: .leading, spacing: Spacing.s6) {
                HStack(spacing: 0) {
                    ForEach(Self.shortMonths, id: \.self) { label in
                        Text(label)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .frame(height: 14)

                Canvas { context, size in
                    let gap: CGFloat = 3
                    let cell = max(6, min(11, (size.width - gap * CGFloat(weeks - 1)) / CGFloat(weeks)))
                    var paths = [Path](repeating: Path(), count: 5)
                    let corner = CGSize(width: 3, height: 3)

                    for offset in 0..<yearSteps.count {
                        let slot = firstOffset + offset
                        let col = slot / 7
                        let row = slot % 7
                        let step = yearSteps[offset]
                        let rect = CGRect(
                            x: CGFloat(col) * (cell + gap),
                            y: CGFloat(row) * (cell + gap),
                            width: cell,
                            height: cell
                        )
                        paths[step].addRoundedRect(in: rect, cornerSize: corner)
                    }

                    for step in 0..<5 where !paths[step].isEmpty {
                        context.fill(paths[step], with: .color(ghost ? StatsGhost.fill : .white.opacity(Self.stepAlphas[step])))
                    }
                }
                .frame(height: 7 * 11 + 6 * 3)
                .recordsSnapshotFrame("chart-every-day-year")
            }
        }
    }

    @ViewBuilder
    private var wideFacts: some View {
        HStack(spacing: Spacing.s16) {
            if let streak = everyDay.streakText, !streak.isEmpty {
                MetaItem(text: streak, glyph: .binge13)
            }
            if let day = everyDay.busiestDayText, !day.isEmpty {
                MetaItem(text: day, glyph: .calendar13)
            }
            if let week = everyDay.busiestWeekText, !week.isEmpty {
                MetaItem(text: week, glyph: .eye13)
            }
        }
    }

    @ViewBuilder
    private var phoneFacts: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if let streak = everyDay.streakText, !streak.isEmpty {
                MetaItem(text: streak, glyph: .binge13)
            }
            if let week = everyDay.busiestWeekText, !week.isEmpty {
                MetaItem(text: week, glyph: .eye13)
            }
        }
    }
}

private nonisolated struct MonthGridData: Equatable, Sendable {
    let monthIndex: Int
    let firstWeekday: Int
    let daysInMonth: Int
    let steps: [Int]
}

private nonisolated struct EveryDayPrepared: Equatable, Sendable {
    let year: Int
    let everyDay: ProfileStats.EveryDay
    let months: [MonthGridData]
    let firstYearOffset: Int
    let weeksCount: Int
    let yearSteps: [Int]

    init(everyDay: ProfileStats.EveryDay, year: Int) {
        self.year = year
        self.everyDay = everyDay
        let cal = WatchDateCalendar.mondayCalendar()

        var monthSteps: [[Int]] = []
        var monthMeta: [(firstWeekday: Int, daysInMonth: Int)] = []
        var monthStartOffsets = [Int](repeating: 0, count: 12)
        var runningOffset = 0

        for monthIndex in 0..<12 {
            let start = cal.date(from: DateComponents(year: year, month: monthIndex + 1, day: 1))
            let daysInMonth = start.flatMap { cal.range(of: .day, in: .month, for: $0)?.count } ?? 30
            let firstWeekday = start.map { (cal.component(.weekday, from: $0) + 5) % 7 } ?? 0
            monthMeta.append((firstWeekday: firstWeekday, daysInMonth: daysInMonth))
            monthSteps.append([Int](repeating: 0, count: daysInMonth))
            monthStartOffsets[monthIndex] = runningOffset
            runningOffset += daysInMonth
        }

        var flatYearSteps = [Int](repeating: 0, count: runningOffset)
        for cell in everyDay.days {
            let parts = cell.date.split(separator: "-")
            guard parts.count == 3,
                  let cellYear = Int(parts[0]),
                  let cellMonth = Int(parts[1]),
                  let cellDay = Int(parts[2]),
                  cellYear == year,
                  (1...12).contains(cellMonth)
            else {
                continue
            }
            let monthIdx = cellMonth - 1
            let dayIdx = cellDay - 1
            guard dayIdx >= 0 && dayIdx < monthMeta[monthIdx].daysInMonth else { continue }
            let clampedStep = min(4, max(0, cell.step))
            monthSteps[monthIdx][dayIdx] = clampedStep
            let yearDayIdx = monthStartOffsets[monthIdx] + dayIdx
            if yearDayIdx >= 0 && yearDayIdx < flatYearSteps.count {
                flatYearSteps[yearDayIdx] = clampedStep
            }
        }

        self.months = (0..<12).map { monthIndex in
            MonthGridData(
                monthIndex: monthIndex,
                firstWeekday: monthMeta[monthIndex].firstWeekday,
                daysInMonth: monthMeta[monthIndex].daysInMonth,
                steps: monthSteps[monthIndex]
            )
        }
        let jan1First = monthMeta.first?.firstWeekday ?? 0
        self.firstYearOffset = jan1First
        self.weeksCount = max(53, (jan1First + runningOffset + 6) / 7)
        self.yearSteps = flatYearSteps
    }
}
