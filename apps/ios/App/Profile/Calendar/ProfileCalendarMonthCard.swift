import Core
import SwiftUI

/// Web `CalendarView` + Duo Board `Overlays-calendar-day.dc.html`: dark `black/22`
/// month panel with month title, summary, `Today` + `‹`/`›` navigation, 6-week
/// poster-stack grid (including leading/trailing dates), EmptyMonth banner, and legend.
struct ProfileCalendarMonthCard: View {
    let calendar: ProfileCalendar
    let activeMonth: String
    let selectedDay: String?
    var onSelectMonth: (String) -> Void
    var onJumpToday: () -> Void
    var onSelectDay: (String, CGRect) -> Void
    var onOpenNextMonth: (String) -> Void

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    private static let shortWeekdays = ["M", "T", "W", "T", "F", "S", "S"]
    private static let wideWeekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

    var body: some View {
        let months = calendar.months
        let currentIdx = months.firstIndex { $0.key == activeMonth } ?? 0
        let currentMonth = months.indices.contains(currentIdx) ? months[currentIdx] : nil
        let prevMonth = currentIdx > 0 ? months[currentIdx - 1] : nil
        let nextMonth = currentIdx + 1 < months.count ? months[currentIdx + 1] : nil

        let showsByID = Dictionary(
            calendar.shows.map { ($0.seriesId, $0) },
            uniquingKeysWith: { first, _ in first }
        )
        let byDate = Dictionary(
            calendar.days.map { ($0.date, $0) },
            uniquingKeysWith: { first, _ in first }
        )
        let cells = monthCells(monthKey: activeMonth)
        let monthDays = calendar.days.filter { $0.date.hasPrefix(activeMonth) }
        let shape = RoundedRectangle(cornerRadius: kitWide ? 20 : 16)

        VStack(alignment: .leading, spacing: kitWide ? 18 : Spacing.s12) {
            if let currentMonth {
                monthHeader(currentMonth, prevMonth: prevMonth, nextMonth: nextMonth)
            }

            if monthDays.isEmpty {
                emptyMonthBanner(activeMonth: activeMonth)
            }

            weekdayHeader

            let gap: CGFloat = switch pose {
            case .closed: 4
            case .tall: 6
            case .wide: 8
            }

            Grid(horizontalSpacing: gap, verticalSpacing: gap) {
                ForEach(0..<(cells.count / 7), id: \.self) { row in
                    GridRow {
                        ForEach(0..<7, id: \.self) { col in
                            let cell = cells[row * 7 + col]
                            let dayData = byDate[cell.iso]
                            ProfileCalendarDayCell(
                                dayNumber: cell.dayNumber,
                                inMonth: cell.inMonth,
                                isPast: cell.iso < calendar.today,
                                isToday: cell.iso == calendar.today,
                                isOpen: selectedDay == cell.iso,
                                dayData: dayData,
                                showsByID: showsByID
                            ) { frame in
                                onSelectDay(cell.iso, frame)
                            }
                        }
                    }
                }
            }

            legendRow
        }
        .padding(.horizontal, kitWide ? Spacing.s24 : Spacing.s12)
        .padding(.vertical, kitWide ? Spacing.s24 : 14)
        .background(.black.opacity(0.22), in: shape)
    }

    private func monthHeader(
        _ month: ProfileCalendar.Month,
        prevMonth: ProfileCalendar.Month?,
        nextMonth: ProfileCalendar.Month?
    ) -> some View {
        HStack(alignment: .center, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s6) {
                    Text(month.label)
                        .font(
                            Font.custom(KitFont.Face.inter.name, size: kitWide ? 30 : 20, relativeTo: .title2)
                                .weight(.bold)
                        )
                        .foregroundStyle(.white)

                    Text(String(month.year))
                        .font(
                            Font.custom(KitFont.Face.inter.name, size: kitWide ? 30 : 20, relativeTo: .title2)
                                .weight(.medium)
                        )
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
                .lineLimit(1)

                if !month.summary.isEmpty {
                    Text(month.summary)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(2)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            HStack(spacing: kitWide ? Spacing.s4 : Spacing.s8) {
                if kitWide {
                    Button("Today", action: onJumpToday)
                        .kitFont(.meta, weight: .medium)
                        .foregroundStyle(.white.opacity(0.85))
                        .padding(.horizontal, 14)
                        .frame(height: 36)
                        .background(.white.opacity(0.06), in: .capsule)
                        .frame(minHeight: 44)
                        .contentShape(.capsule)
                        .padding(.vertical, -Spacing.s4)
                        .padding(.trailing, Spacing.s4)
                        .buttonStyle(.plain)
                }

                navButton(
                    glyph: .chevronLeft16,
                    label: "Previous month",
                    disabled: prevMonth == nil
                ) {
                    if let prevMonth { onSelectMonth(prevMonth.key) }
                }

                navButton(
                    glyph: .chevronRight16,
                    label: "Next month",
                    disabled: nextMonth == nil
                ) {
                    if let nextMonth { onSelectMonth(nextMonth.key) }
                }
            }
        }
        .padding(.horizontal, kitWide ? 10 : Spacing.s4)
    }

    private func navButton(
        glyph: Glyph,
        label: String,
        disabled: Bool,
        action: @escaping () -> Void
    ) -> some View {
        let size: CGFloat = kitWide ? 36 : 34
        return Button(action: action) {
            GlyphIcon(glyph: glyph, size: 16)
                .foregroundStyle(.white.opacity(0.85))
                .frame(width: size, height: size)
                .background(.white.opacity(0.06), in: .rect(cornerRadius: 10))
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(.rect)
                .padding(-Spacing.s4)
        }
        .buttonStyle(.plain)
        .opacity(disabled ? 0.35 : 1)
        .disabled(disabled)
        .accessibilityLabel(label)
    }

    private func emptyMonthBanner(activeMonth: String) -> some View {
        let nextDated = calendar.days.first { $0.date > "\(activeMonth)-31" }
        let nextKey = nextDated.map { String($0.date.prefix(7)) }
        let nextLabel = nextKey.flatMap { key in
            calendar.months.first { $0.key == key }?.label
        }
        let shape = RoundedRectangle(cornerRadius: kitWide ? 12 : 20)

        return HStack(spacing: 10) {
            GlyphIcon(glyph: .calendar22, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)

            Text("Nothing dated this month.")
                .kitFont(kitWide ? .meta : .caption)
                .foregroundStyle(.white.opacity(0.75))
                .frame(maxWidth: .infinity, alignment: .leading)

            if let nextKey, let nextLabel {
                Button("Jump to \(nextLabel)") {
                    onOpenNextMonth(nextKey)
                }
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white)
                .padding(.horizontal, 14)
                .frame(height: 32)
                .background(.white.opacity(0.1), in: .rect(cornerRadius: 10))
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, kitWide ? 14 : Spacing.s12)
        .padding(.vertical, kitWide ? Spacing.s12 : 10)
        .background(.white.opacity(0.05), in: shape)
    }

    private var weekdayHeader: some View {
        let labels = kitWide ? Self.wideWeekdays : Self.shortWeekdays
        return HStack(spacing: kitWide ? 8 : 4) {
            ForEach(Array(labels.enumerated()), id: \.offset) { _, label in
                Text(label.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(maxWidth: .infinity, alignment: kitWide ? .leading : .center)
                    .padding(.leading, kitWide ? 10 : 0)
            }
        }
        .accessibilityHidden(true)
    }

    private var legendRow: some View {
        FlowLayout(spacing: 18, lineSpacing: Spacing.s6) {
            HStack(spacing: Spacing.s6) {
                Circle()
                    .fill(Color.pink)
                    .frame(width: kitWide ? 10 : 8, height: kitWide ? 10 : 8)
                Text("Premiere")
            }

            HStack(spacing: Spacing.s6) {
                Circle()
                    .strokeBorder(Color.cyan, lineWidth: 2.5)
                    .frame(width: kitWide ? 10 : 8, height: kitWide ? 10 : 8)
                Text("Finale")
            }

            if kitWide {
                Text("×N · episodes that day")
            }

            HStack(spacing: Spacing.s6) {
                if kitWide {
                    let badgeBg = Color(.sRGB, red: 14 / 255, green: 17 / 255, blue: 18 / 255)
                    ZStack {
                        Circle().fill(badgeBg)
                        Circle().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                        GlyphIcon(glyph: .binge13, size: 11)
                            .foregroundStyle(.white.opacity(0.8))
                    }
                    .frame(width: 20, height: 20)
                    Text("Grey · waiting to binge")
                } else {
                    Circle()
                        .strokeBorder(.white.opacity(0.6), lineWidth: 1.5)
                        .frame(width: 8, height: 8)
                    Text("Waiting")
                }
            }
        }
        .kitFont(.caption)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.horizontal, kitWide ? 10 : Spacing.s4)
    }

    private struct DayGridCell {
        let iso: String
        let dayNumber: Int
        let inMonth: Bool
    }

    private func monthCells(monthKey: String) -> [DayGridCell] {
        let parts = monthKey.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 2 else { return [] }
        let cal = WatchDateCalendar.mondayCalendar()
        guard let start = cal.date(from: DateComponents(year: parts[0], month: parts[1], day: 1)),
              let dayRange = cal.range(of: .day, in: .month, for: start) else {
            return []
        }

        let weekday = cal.component(.weekday, from: start)
        let leadingBlanks = (weekday + 5) % 7
        let totalDays = dayRange.count
        let totalCells = max(35, ((leadingBlanks + totalDays + 6) / 7) * 7)
        let firstGridDate = cal.date(byAdding: .day, value: -leadingBlanks, to: start) ?? start

        return (0..<totalCells).compactMap { offset in
            guard let date = cal.date(byAdding: .day, value: offset, to: firstGridDate) else {
                return nil
            }
            let comps = cal.dateComponents([.year, .month, .day], from: date)
            guard let y = comps.year, let m = comps.month, let d = comps.day else {
                return nil
            }
            let iso = String(format: "%04d-%02d-%02d", y, m, d)
            let inMonth = y == parts[0] && m == parts[1]
            return DayGridCell(iso: iso, dayNumber: d, inMonth: inMonth)
        }
    }
}
