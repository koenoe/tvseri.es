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

    private static let stepAlphas: [Double] = [0.045, 0.14, 0.26, 0.46, 0.82]
    private static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    var body: some View {
        let stepsByDate = Dictionary(everyDay.days.map { ($0.date, $0.step) }, uniquingKeysWith: { first, _ in first })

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
                        yearHeatmap(stepsByDate: stepsByDate)
                        wideFacts
                    } else {
                        phoneMiniMonths(stepsByDate: stepsByDate)
                        phoneFacts
                    }
                }
            }
        )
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

    private func phoneMiniMonths(stepsByDate: [String: Int]) -> some View {
        let colCount = pose == .closed ? 3 : 4
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s12, alignment: .top), count: colCount)

        return LazyVGrid(columns: columns, spacing: Spacing.s16) {
            ForEach(0..<12, id: \.self) { monthIndex in
                let month = monthIndex + 1
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Text(Self.shortMonths[monthIndex])
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))

                    miniMonthCanvas(month: month, stepsByDate: stepsByDate)
                        .frame(height: pose == .closed ? 74 : 88)
                }
            }
        }
    }

    private func miniMonthCanvas(month: Int, stepsByDate: [String: Int]) -> some View {
        let cal = WatchDateCalendar.mondayCalendar()
        let start = cal.date(from: DateComponents(year: year, month: month, day: 1))
        let daysInMonth = start.flatMap { cal.range(of: .day, in: .month, for: $0)?.count } ?? 30
        let firstWeekday = start.map { (cal.component(.weekday, from: $0) + 5) % 7 } ?? 0

        return Canvas { context, size in
            let cols: CGFloat = 7
            let rows: CGFloat = 6
            let gap: CGFloat = 2
            let cell = min((size.width - gap * (cols - 1)) / cols, (size.height - gap * (rows - 1)) / rows)

            for day in 1...daysInMonth {
                let slot = firstWeekday + day - 1
                let col = slot % 7
                let row = slot / 7
                let iso = String(format: "%04d-%02d-%02d", year, month, day)
                let step = min(4, max(0, stepsByDate[iso] ?? 0))
                let alpha = Self.stepAlphas[step]
                let rect = CGRect(
                    x: CGFloat(col) * (cell + gap),
                    y: CGFloat(row) * (cell + gap),
                    width: cell,
                    height: cell
                )
                context.fill(
                    Path(roundedRect: rect, cornerRadius: 2.5),
                    with: .color(.white.opacity(alpha))
                )
            }
        }
    }

    private func yearHeatmap(stepsByDate: [String: Int]) -> some View {
        let cal = WatchDateCalendar.mondayCalendar()
        let start = cal.date(from: DateComponents(year: year, month: 1, day: 1))
        let totalDays = (cal.date(from: DateComponents(year: year + 1, month: 1, day: 1)).flatMap { end in
            start.flatMap { cal.dateComponents([.day], from: $0, to: end).day }
        }) ?? 365
        let firstOffset = start.map { (cal.component(.weekday, from: $0) + 5) % 7 } ?? 0
        let weeks = max(53, (firstOffset + totalDays + 6) / 7)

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
                    guard let start else { return }

                    for offset in 0..<totalDays {
                        guard let date = cal.date(byAdding: .day, value: offset, to: start) else { continue }
                        let slot = firstOffset + offset
                        let col = slot / 7
                        let row = slot % 7
                        let comps = cal.dateComponents([.year, .month, .day], from: date)
                        let iso = String(format: "%04d-%02d-%02d", comps.year ?? year, comps.month ?? 1, comps.day ?? 1)
                        let step = min(4, max(0, stepsByDate[iso] ?? 0))
                        let rect = CGRect(
                            x: CGFloat(col) * (cell + gap),
                            y: CGFloat(row) * (cell + gap),
                            width: cell,
                            height: cell
                        )
                        context.fill(
                            Path(roundedRect: rect, cornerRadius: 3),
                            with: .color(.white.opacity(Self.stepAlphas[step]))
                        )
                    }
                }
                .frame(height: 7 * 11 + 6 * 3)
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
