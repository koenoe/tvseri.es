import Core
import SwiftUI

/// Web `CalendarView` + Duo Board `Overlays-calendar-day.dc.html`: dark `black/22`
/// month panel with month title, summary, `Today` + `‹`/`›` navigation, 6-week
/// poster-stack grid (including leading/trailing dates), EmptyMonth banner, and legend.
struct ProfileCalendarMonthCard: View {
    let calendar: ProfileCalendar
    /// `ProfileSession.calendarRevision`: what the derived index is checked
    /// against, so a render never compares whole calendars.
    let revision: Int
    let activeMonth: String
    let selectedDay: String?
    var onSelectMonth: (String) -> Void
    var onJumpToday: () -> Void
    var onSelectDay: (String, CGRect) -> Void
    var onOpenNextMonth: (String) -> Void
    /// The empty month's No date yet · N: the page's No date yet section.
    var onOpenNoDateYet: (() -> Void)? = nil
    /// The Library's Calendar moves ‹ › and Today to the system toolbar.
    var showsNavigation = true
    /// The closed Library Calendar's week strip: only this day's week row.
    var weekOf: String? = nil
    /// The Library Calendar's week strip title opens the month panel, its ⌄
    /// the grid's one trigger (owner, 10 Dec: no Months button in the bar).
    var onTapTitle: (() -> Void)? = nil
    /// The Library Calendar's month panel: Today under the month's name in
    /// every pose, and the grid alone, no legend.
    var inPanel = false
    /// The month's summary under its name (open wide it always is): the
    /// Library Calendar's compact month, the closed display's cells in a pane.
    var showsSummary = false
    /// Today beside ‹ › in the header (open wide and in the panel it always
    /// is): the Library Calendar's every form (owner, 10 Dec), the name at
    /// title3 and ‹ › one capsule; closed they go under the name.
    var showsToday = false

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var stepDirection: CGFloat = 1
    @State private var stepped = false
    @State private var cachedIndex: CalendarLookupIndex?

    private static let shortWeekdays = ["M", "T", "W", "T", "F", "S", "S"]
    private static let wideWeekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

    var body: some View {
        let months = calendar.months
        let currentIdx = months.firstIndex { $0.key == activeMonth } ?? 0
        let currentMonth = months.indices.contains(currentIdx) ? months[currentIdx] : nil
        let prevMonth = currentIdx > 0 ? months[currentIdx - 1] : nil
        let nextMonth = currentIdx + 1 < months.count ? months[currentIdx + 1] : nil
        let resolvedIndex: CalendarLookupIndex = if let cachedIndex, cachedIndex.revision == revision {
            cachedIndex
        } else {
            CalendarLookupIndex(calendar: calendar, revision: revision)
        }
        let cells = resolvedIndex.cellsByMonth[activeMonth] ?? Self.monthCells(monthKey: activeMonth)
        let hasDaysInMonth = resolvedIndex.monthsWithDays.contains(activeMonth)
        let monthHasHeld = (currentMonth?.hasHeld ?? false)
            || resolvedIndex.monthsWithHeld.contains(activeMonth)
        let showsPosters = pose != .closed
        let shape = RoundedRectangle(cornerRadius: kitWide ? 20 : 16)
        let slideTransition = PageSlideTransition.directional(
            stepped: stepped,
            direction: stepDirection,
            reduceMotion: reduceMotion
        )
        let stepAnimation: Animation = stepped && !reduceMotion
            ? PageSlideTransition.curve
            : .easeOut(duration: 0.2)
        let gap: CGFloat = switch pose {
        case .closed: 0
        case .tall: 6
        case .wide: 8
        }
        let rowCount = cells.count / 7
        let weekRow = weekOf.flatMap { iso in cells.firstIndex { $0.iso == iso } }.map { $0 / 7 }
        let rows = weekRow.map { [$0] } ?? Array(0..<rowCount)

        VStack(alignment: .leading, spacing: kitWide ? 18 : Spacing.s12) {
            if let currentMonth {
                monthHeader(
                    currentMonth,
                    prevMonth: prevMonth,
                    nextMonth: nextMonth,
                    slideTransition: slideTransition
                )
            }

            weekdayHeader

            ZStack(alignment: .topLeading) {
                VStack(alignment: .leading, spacing: kitWide ? 18 : Spacing.s12) {
                    if !hasDaysInMonth {
                        emptyMonthBanner(activeMonth: activeMonth, index: resolvedIndex)
                    }

                    VStack(spacing: gap) {
                        ForEach(rows, id: \.self) { row in
                            HStack(spacing: gap) {
                                ForEach(0..<7, id: \.self) { col in
                                    let cell = cells[row * 7 + col]
                                    let summary = resolvedIndex.daySummaries[cell.iso]
                                    let cellModel = ProfileCalendarDayCell.Model(
                                        iso: cell.iso,
                                        dayNumber: cell.dayNumber,
                                        inMonth: cell.inMonth,
                                        isPast: cell.iso < calendar.today,
                                        isToday: cell.iso == calendar.today,
                                        isOpen: selectedDay == cell.iso,
                                        pose: pose,
                                        hasTickets: summary?.hasTickets ?? false,
                                        accessibilityLabel: summary?.accessibilityLabel ?? "",
                                        dotMarks: summary?.dotMarks ?? [],
                                        posters: summary?.posters ?? [],
                                        allHeld: summary?.allHeld ?? false,
                                        hasPremiere: summary?.hasPremiere ?? false,
                                        hasFinale: summary?.hasFinale ?? false,
                                        episodeCount: summary?.episodeCount ?? 0
                                    )
                                    ProfileCalendarDayCell(model: cellModel) { frame in
                                        onSelectDay(cellModel.iso, frame)
                                    }
                                    .equatable()
                                    .frame(maxWidth: .infinity)
                                }
                            }
                            .overlay(alignment: .top) {
                                if !showsPosters {
                                    Rectangle()
                                        .fill(.white.opacity(0.08))
                                        .frame(height: 1)
                                }
                            }
                        }
                    }

                    if weekRow == nil && !inPanel {
                        legendRow(showsPosters: showsPosters, monthHasHeld: monthHasHeld)
                    }
                }
                .id(activeMonth)
                .transition(slideTransition)
            }
            .clipped()
        }
        .contentShape(.rect)
        .gesture(
            HorizontalPageSwipe { tx, vx in
                if (tx < -48 || vx < -320), let nextMonth {
                    stepToMonth(nextMonth.key)
                } else if (tx > 48 || vx > 320), let prevMonth {
                    stepToMonth(prevMonth.key)
                }
            }
        )
        .animation(stepAnimation, value: activeMonth)
        .sensoryFeedback(.selection, trigger: activeMonth)
        .onAppear {
            if cachedIndex?.revision != revision {
                cachedIndex = CalendarLookupIndex(calendar: calendar, revision: revision)
            }
        }
        .onChange(of: revision) { _, next in
            cachedIndex = CalendarLookupIndex(calendar: calendar, revision: next)
        }
        .padding(.horizontal, kitWide ? Spacing.s24 : Spacing.s12)
        .padding(.vertical, kitWide ? Spacing.s24 : 14)
        .background(.black.opacity(0.22), in: shape)
    }

    private func stepToMonth(_ targetKey: String) {
        guard targetKey != activeMonth else { return }
        stepDirection = targetKey >= activeMonth ? 1 : -1
        stepped = true
        onSelectMonth(targetKey)
    }

    @ViewBuilder
    private func monthHeader(
        _ month: ProfileCalendar.Month,
        prevMonth: ProfileCalendar.Month?,
        nextMonth: ProfileCalendar.Month?,
        slideTransition: AnyTransition
    ) -> some View {
        let today = kitWide || inPanel || showsToday
        if showsNavigation && compactToday {
            // One row where the name leaves room (held tall); else Today ‹ ›
            // under the name, as the panel's card (closed: the card's 285 pt
            // can't hold "September 2026 ⌄", Today and ‹ › in one row). Only
            // past that, at the largest type, Today gives way: never a
            // truncated month.
            ViewThatFits(in: .horizontal) {
                headerRow(month, prevMonth: prevMonth, nextMonth: nextMonth, slideTransition: slideTransition, today: true, stacked: false)
                headerRow(month, prevMonth: prevMonth, nextMonth: nextMonth, slideTransition: slideTransition, today: true, stacked: true)
                headerRow(month, prevMonth: prevMonth, nextMonth: nextMonth, slideTransition: slideTransition, today: false, stacked: false)
            }
        } else {
            headerRow(month, prevMonth: prevMonth, nextMonth: nextMonth, slideTransition: slideTransition, today: today, stacked: inPanel)
        }
    }

    private func headerRow(
        _ month: ProfileCalendar.Month,
        prevMonth: ProfileCalendar.Month?,
        nextMonth: ProfileCalendar.Month?,
        slideTransition: AnyTransition,
        today: Bool,
        stacked: Bool
    ) -> some View {
        // Drawn under the name open wide (the web's desktop month header);
        // elsewhere only VoiceOver hears it, as the web's phone grid says it.
        let summaryShown = (kitWide || showsSummary) && !month.summary.isEmpty
        let name = "\(month.label) \(String(month.year))"
        // The narrow header with Today: the name at title3 (canvas, 10 Dec).
        let nameToken: KitFont = compactToday ? .title3 : .title2
        let nameSize: CGFloat? = compactToday ? nil : kitWide ? 30 : 20
        let nameLine: CGFloat? = compactToday ? nil : kitWide ? 36 : 28
        // The panel's narrow card (and the closed strip's): Today and ‹ › go
        // under the month's name.
        let layout = stacked
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s8))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s12))
        return layout {
            ZStack(alignment: .leading) {
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.s6) {
                        Text(month.label)
                            // `MONTH_NAME`: −0.02em at every width.
                            .kitFont(nameToken, weight: compactToday ? .semibold : .bold, size: nameSize, lineHeight: nameLine, tracking: -0.02)
                            .foregroundStyle(.white)

                        Text(String(month.year))
                            .kitFont(nameToken, weight: .medium, size: nameSize, lineHeight: nameLine, tracking: -0.02)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))

                        if onTapTitle != nil {
                            GlyphIcon(glyph: .chevronDown16, size: 14)
                                .foregroundStyle(.white.opacity(0.6))
                                .accessibilityHidden(true)
                        }
                    }
                    .lineLimit(1)

                    if summaryShown {
                        Text(month.summary)
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(2)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel(month.summary.isEmpty ? name : "\(name), \(month.summary)")
                .id(month.key)
                .transition(slideTransition)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .clipped()
            .overlay {
                if let onTapTitle {
                    Button(action: onTapTitle) {
                        Color.clear.contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(name)
                    .accessibilityHint("Opens the months")
                }
            }

            if showsNavigation {
                navigation(prevMonth: prevMonth, nextMonth: nextMonth, today: today)
            }
        }
        .padding(.horizontal, kitWide ? 10 : Spacing.s4)
    }

    private func navigation(prevMonth: ProfileCalendar.Month?, nextMonth: ProfileCalendar.Month?, today: Bool) -> some View {
        HStack(spacing: kitWide ? Spacing.s4 : Spacing.s8) {
            if today {
                Button("Today") {
                    let todayMonth = String(calendar.today.prefix(7))
                    let targetMonth = calendar.months.contains(where: { $0.key == todayMonth })
                        ? todayMonth
                        : (calendar.months.first?.key ?? activeMonth)
                    if targetMonth != activeMonth {
                        stepDirection = targetMonth >= activeMonth ? 1 : -1
                        stepped = true
                    }
                    onJumpToday()
                }
                // `TODAY_BUTTON`: meta 500.
                .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, label: .meta))
                .padding(.trailing, compactToday ? 0 : Spacing.s4)
            }

            if compactToday {
                // ‹ › as one 88 pt capsule: two 44 pt targets, no gap.
                HStack(spacing: 0) {
                    stepButtons(prevMonth: prevMonth, nextMonth: nextMonth, joined: true)
                }
                .background(.white.opacity(0.06), in: .capsule)
            } else {
                stepButtons(prevMonth: prevMonth, nextMonth: nextMonth, joined: false)
            }
        }
    }

    /// The narrow header with Today beside ‹ › (the Library Calendar's strip
    /// and compact month); open wide and the panel keep their own.
    private var compactToday: Bool { showsToday && !kitWide && !inPanel }

    @ViewBuilder
    private func stepButtons(prevMonth: ProfileCalendar.Month?, nextMonth: ProfileCalendar.Month?, joined: Bool) -> some View {
        navButton(
            glyph: .chevronLeft16,
            label: "Previous month",
            disabled: prevMonth == nil,
            joined: joined
        ) {
            if let prevMonth { stepToMonth(prevMonth.key) }
        }

        navButton(
            glyph: .chevronRight16,
            label: "Next month",
            disabled: nextMonth == nil,
            joined: joined
        ) {
            if let nextMonth { stepToMonth(nextMonth.key) }
        }
    }

    private func navButton(
        glyph: Glyph,
        label: String,
        disabled: Bool,
        joined: Bool,
        action: @escaping () -> Void
    ) -> some View {
        let size: CGFloat = kitWide ? 36 : 34
        return Button(action: action) {
            if joined {
                // A half of the shared capsule: 44 wide, its height the
                // capsule's, the hit grown to 44 tall.
                GlyphIcon(glyph: glyph, size: 16)
                    .foregroundStyle(.white.opacity(0.85))
                    .frame(width: 44, height: 34)
                    .contentShape(.rect.inset(by: -5))
            } else {
                GlyphIcon(glyph: glyph, size: 16)
                    .foregroundStyle(.white.opacity(0.85))
                    .frame(width: size, height: size)
                    .background(.white.opacity(0.06), in: .rect(cornerRadius: 10))
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(.rect)
                    .padding(-Spacing.s4)
            }
        }
        .buttonStyle(.plain)
        .opacity(disabled ? 0.35 : 1)
        .disabled(disabled)
        .accessibilityLabel(label)
    }

    /// Over an empty month. Nothing dated from it on (the web's
    /// `EmptyMonth`): why, and No date yet · N to the series still waiting
    /// for a date. A later month dated: the way to it.
    private func emptyMonthBanner(activeMonth: String, index: CalendarLookupIndex) -> some View {
        let nextKey = index.nextDatedMonthByMonth[activeMonth]
        let nextLabel = nextKey.flatMap { key in
            calendar.months.first { $0.key == key }?.label
        }
        let noDateLink = nextKey == nil && calendar.noDateYet.total > 0 && onOpenNoDateYet != nil
        // Round enough for the link's 10 corners 12 in (`BANNER_WITH_LINK`).
        let shape = RoundedRectangle(cornerRadius: kitWide ? (noDateLink ? 22 : 12) : 20)

        return HStack(spacing: 10) {
            GlyphIcon(glyph: .calendar22, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)

            Text(nextKey == nil ? Self.nothingAhead(activeMonth, months: calendar.months) : "Nothing dated this month.")
                .kitFont(kitWide ? .meta : .caption)
                .foregroundStyle(.white.opacity(0.75))
                .frame(maxWidth: .infinity, alignment: .leading)

            if let nextKey, let nextLabel {
                Button("Jump to \(nextLabel)") {
                    if nextKey != activeMonth {
                        stepDirection = nextKey >= activeMonth ? 1 : -1
                        stepped = true
                    }
                    onOpenNextMonth(nextKey)
                }
                .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, label: .bodySm))
            } else if noDateLink, let onOpenNoDateYet {
                noDateYetLink(count: calendar.noDateYet.total, action: onOpenNoDateYet)
            }
        }
        .padding(.horizontal, kitWide ? 14 : Spacing.s12)
        .padding(.vertical, kitWide ? Spacing.s12 : 10)
        .background(.white.opacity(0.05), in: shape)
    }

    /// "Nothing is dated in December or later yet." (`EmptyMonth`).
    static func nothingAhead(_ monthKey: String, months: [ProfileCalendar.Month]) -> String {
        let name = months.first { $0.key == monthKey }?.label ?? ""
        return "Nothing is dated in \(name) or later yet."
    }

    /// The web's `EmptyMonth` link: 32 tall (44 to the finger), white/10 on
    /// 10 corners, the count and a chevron.
    private func noDateYetLink(count: Int, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: Spacing.s4) {
                Text("No date yet · \(count.formatted())")
                    .kitFont(.bodySm, weight: .medium)
                    .lineLimit(1)
                GlyphIcon(glyph: .chevronRight13, size: 13)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white)
            .padding(.leading, 14)
            .padding(.trailing, Spacing.s12)
            .frame(height: 32)
            .background(.white.opacity(0.1), in: .rect(cornerRadius: 10))
            .padding(.vertical, Spacing.s6)
            .contentShape(.rect)
            .padding(.vertical, -Spacing.s6)
        }
        .buttonStyle(.plain)
        .fixedSize()
    }

    private var weekdayHeader: some View {
        let labels = kitWide ? Self.wideWeekdays : Self.shortWeekdays
        return HStack(spacing: kitWide ? 8 : 4) {
            ForEach(Array(labels.enumerated()), id: \.offset) { _, label in
                // `WeekdayRow`: the overline on a 16 line from md, 24 on a phone.
                Text(label.uppercased())
                    .kitFont(.overline, lineHeight: kitWide ? 16 : 24)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(maxWidth: .infinity, alignment: kitWide ? .leading : .center)
                    .padding(.leading, kitWide ? 10 : 0)
            }
        }
        .accessibilityHidden(true)
    }

    private func legendRow(showsPosters: Bool, monthHasHeld: Bool) -> some View {
        let dotSize: CGFloat = showsPosters ? 10 : 8
        return FlowLayout(spacing: 18, lineSpacing: Spacing.s6) {
            HStack(spacing: Spacing.s6) {
                Circle()
                    .fill(Color.pink)
                    .frame(width: dotSize, height: dotSize)
                Text("Premiere")
            }

            HStack(spacing: Spacing.s6) {
                Circle()
                    .strokeBorder(Color.cyan, lineWidth: 2.5)
                    .frame(width: dotSize, height: dotSize)
                Text("Finale")
            }

            if showsPosters {
                Text("×N · episodes that day")
            }

            if monthHasHeld {
                HStack(spacing: Spacing.s6) {
                    if showsPosters {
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
                            .accessibilityLabel("Waiting to binge")
                    }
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

    private struct DaySummary {
        let dotMarks: [ProfileCalendarDayCell.DotMark]
        let posters: [ProfileCalendarDayCell.MiniPoster]
        let allHeld: Bool
        let hasPremiere: Bool
        let hasFinale: Bool
        let episodeCount: Int
        let hasTickets: Bool
        let accessibilityLabel: String
    }

    /// Everything the grid derives from one calendar answer, built once per
    /// answer: each month's 42 cells included (built here, never in `body`).
    private struct CalendarLookupIndex {
        let revision: Int
        let cellsByMonth: [String: [DayGridCell]]
        let daySummaries: [String: DaySummary]
        let monthsWithDays: Set<String>
        let monthsWithHeld: Set<String>
        let nextDatedMonthByMonth: [String: String]

        init(calendar: ProfileCalendar, revision: Int) {
            self.revision = revision
            self.cellsByMonth = Dictionary(
                calendar.months.map { ($0.key, ProfileCalendarMonthCard.monthCells(monthKey: $0.key)) },
                uniquingKeysWith: { first, _ in first }
            )
            let showsByID = Dictionary(
                calendar.shows.map { ($0.seriesId, $0) },
                uniquingKeysWith: { first, _ in first }
            )
            var summaries: [String: DaySummary] = [:]
            summaries.reserveCapacity(calendar.days.count)
            var withDays: Set<String> = []
            var withHeld: Set<String> = []

            for day in calendar.days {
                let monthKey = String(day.date.prefix(7))
                withDays.insert(monthKey)
                if day.tickets.contains(where: \.held) {
                    withHeld.insert(monthKey)
                }
                let posters = day.tickets.prefix(3).map { ticket in
                    let show = showsByID[ticket.seriesId]
                    return ProfileCalendarDayCell.MiniPoster(
                        poster: show?.poster ?? "",
                        title: show?.title ?? ""
                    )
                }
                summaries[day.date] = DaySummary(
                    dotMarks: ProfileCalendarDayCell.dotMarks(for: day),
                    posters: posters,
                    allHeld: day.allHeld,
                    hasPremiere: day.hasPremiere,
                    hasFinale: day.hasFinale,
                    episodeCount: day.episodeCount,
                    hasTickets: !day.tickets.isEmpty,
                    accessibilityLabel: "\(day.date), \(day.summary)"
                )
            }

            self.daySummaries = summaries
            self.monthsWithDays = withDays
            self.monthsWithHeld = withHeld

            var nextByMonth: [String: String] = [:]
            for month in calendar.months {
                if let nextDated = calendar.days.first(where: { $0.date > "\(month.key)-31" }) {
                    nextByMonth[month.key] = String(nextDated.date.prefix(7))
                }
            }
            self.nextDatedMonthByMonth = nextByMonth
        }
    }

    /// Always 6 weeks, as the web's grid: no month moves the legend below it.
    private static let gridCells = 42

    private static func monthCells(monthKey: String) -> [DayGridCell] {
        let parts = monthKey.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 2 else { return [] }
        let cal = WatchDateCalendar.mondayCalendar()
        guard let start = cal.date(from: DateComponents(year: parts[0], month: parts[1], day: 1)) else {
            return []
        }

        let weekday = cal.component(.weekday, from: start)
        let leadingBlanks = (weekday + 5) % 7
        let firstGridDate = cal.date(byAdding: .day, value: -leadingBlanks, to: start) ?? start

        return (0..<gridCells).compactMap { offset in
            guard let date = cal.date(byAdding: .day, value: offset, to: firstGridDate) else {
                return nil
            }
            let comps = cal.dateComponents([.year, .month, .day], from: date)
            guard let y = comps.year, let m = comps.month, let d = comps.day else {
                return nil
            }
            let yearText = if y < 10 {
                "000\(y)"
            } else if y < 100 {
                "00\(y)"
            } else if y < 1000 {
                "0\(y)"
            } else {
                "\(y)"
            }
            let monthText = m < 10 ? "0\(m)" : "\(m)"
            let dayText = d < 10 ? "0\(d)" : "\(d)"
            let iso = "\(yearText)-\(monthText)-\(dayText)"
            let inMonth = y == parts[0] && m == parts[1]
            return DayGridCell(iso: iso, dayNumber: d, inMonth: inMonth)
        }
    }
}
