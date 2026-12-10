import Core
import SwiftUI

/// The Calendar page's content in its form (`LibraryCalendarForm`): the web's
/// desktop month, the compact month and the picked day, or the week strip
/// and the day; then the series without a date yet.
struct LibraryCalendarBody: View {
    @Bindable var session: ProfileSession
    let form: LibraryCalendarForm
    var onOpenMonths: () -> Void
    var onOpenLibrary: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// Built once: its month is today's.
    private static let placeholder = ProfileCalendar.placeholder()
    private static let noDateID = "calendar-nodate"

    var body: some View {
        let calendar = session.calendar ?? Self.placeholder
        let loading = session.calendar == nil
        let activeMonth = session.selectedCalendarMonth ?? calendar.months.first?.key ?? ""
        let month = calendar.months.first { $0.key == activeMonth }

        ScrollViewReader { proxy in
            VStack(alignment: .leading, spacing: Spacing.s24) {
                // The page's name is its own title only: the sidebar never
                // repeats it.
                LibraryPageTitle(title: "Calendar", summary: titleSummary(calendar, month: month, loading: loading))

                if session.calendar == nil, session.calendarError != nil {
                    RetryLine(message: "Calendar didn’t load.") {
                        await session.retry(.calendar, model: model)
                    }
                    .padding(.horizontal, Spacing.page)
                } else if !loading, calendar.days.isEmpty, calendar.noDateYet.total == 0 {
                    ProfileCalendarEmpty(isOwner: calendar.isOwner, username: calendar.username, onOpenLibrary: onOpenLibrary)
                        .padding(.horizontal, Spacing.page)
                } else {
                    content(calendar, activeMonth: activeMonth)
                        .placeholderPage(loading)
                        .snapshotFramePrefix(loading ? "placeholder-" : "")
                }
            }
            // The months panel's "No date yet".
            .onChange(of: session.calendarNoDateJumps) { _, _ in
                withAnimation(reduceMotion ? nil : .snappy) {
                    proxy.scrollTo(Self.noDateID, anchor: .top)
                }
            }
        }
        // The strip and the compact month always show a day under them; the
        // month form opens one only as its popover.
        .onChange(of: session.calendarRevision, initial: true) { _, _ in pickDayIfNeeded() }
        .onChange(of: form) { _, _ in pickDayIfNeeded() }
        .onChange(of: session.selectedCalendarDay) { _, _ in pickDayIfNeeded() }
        .environment(\.openSeriesHistory) { seriesID in
            let show = calendar.shows.first { $0.seriesId == seriesID }
            presenter.openHistory(
                seriesID: seriesID,
                title: show?.title ?? "",
                poster: show?.poster ?? "",
                backdrop: "",
                color: show?.backdropColor ?? "",
                model: model
            )
        }
    }

    /// One summary line: the strip's month header has none, so its month's
    /// goes under the title; the other forms say it under the month's name.
    /// Nil (a ghost line) while the strip's month is still to come.
    private func titleSummary(_ calendar: ProfileCalendar, month: ProfileCalendar.Month?, loading: Bool) -> String? {
        guard form == .strip else { return "" }
        return loading ? nil : (month?.summary ?? calendar.summary)
    }

    private func pickDayIfNeeded() {
        if form != .month { session.openCalendarDayIfNone() }
    }

    @ViewBuilder
    private func content(_ calendar: ProfileCalendar, activeMonth: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            switch form {
            case .month:
                monthGrid(calendar, activeMonth: activeMonth)
            case .compact:
                compactMonth(calendar, activeMonth: activeMonth)
                LibraryCalendarDay(session: session, calendar: calendar)
            case .strip:
                weekStrip(calendar, activeMonth: activeMonth)
                LibraryCalendarDay(session: session, calendar: calendar)
            }

            if calendar.noDateYet.total > 0 {
                // The compact page is the closed display's width: its
                // one-column tiles, as the web's below `md`.
                ProfileCalendarNoDateYet(noDateYet: calendar.noDateYet)
                    .environment(\.pose, form == .compact ? .closed : pose)
                    .environment(\.kitWide, form == .compact ? false : kitWide)
                    .recordsSnapshotFrame("calendar-nodate")
                    .id(Self.noDateID)
            }
        }
        .padding(.horizontal, Spacing.page)
    }

    /// The web's desktop month: poster cells, the legend (Today ‹ › are the
    /// toolbar's); a day opens as the popover on its cell (the Library's
    /// presenter).
    private func monthGrid(_ calendar: ProfileCalendar, activeMonth: String) -> some View {
        let dayOpen = if case .calendarDay = presenter.presentation.activeTarget { true } else { false }
        return ProfileCalendarMonthCard(
            calendar: calendar,
            revision: session.calendarRevision,
            activeMonth: activeMonth,
            selectedDay: dayOpen ? session.selectedCalendarDay : nil,
            onSelectMonth: { session.showCalendarMonth($0) },
            onJumpToday: { session.showCalendarToday() },
            onSelectDay: { date, frame in presenter.openCalendarDay(date: date, frame: frame) },
            onOpenNextMonth: { session.showCalendarMonth($0) },
            onOpenNoDateYet: { session.calendarNoDateJumps += 1 },
            showsNavigation: false,
            monthStep: session.calendarMonthStep
        )
        // The web's desktop cells at any pose wide enough for them.
        .environment(\.pose, .wide)
        .environment(\.kitWide, true)
        .recordsSnapshotFrame("calendar-month")
    }

    /// The month in the closed display's cells, as the web draws it at this
    /// width, with the summary the header open wide always has.
    private func compactMonth(_ calendar: ProfileCalendar, activeMonth: String) -> some View {
        ProfileCalendarMonthCard(
            calendar: calendar,
            revision: session.calendarRevision,
            activeMonth: activeMonth,
            selectedDay: session.selectedCalendarDay,
            onSelectMonth: { session.showCalendarMonth($0) },
            onJumpToday: { session.showCalendarToday() },
            onSelectDay: { date, _ in session.selectCalendarDay(date) },
            onOpenNextMonth: { session.showCalendarMonth($0) },
            onOpenNoDateYet: { session.calendarNoDateJumps += 1 },
            showsNavigation: false,
            monthStep: session.calendarMonthStep,
            showsSummary: true
        )
        .environment(\.pose, .closed)
        .environment(\.kitWide, false)
        .recordsSnapshotFrame("calendar-month")
    }

    /// The picked day's week under the month's name, alone on its row (Today
    /// ‹ › are the toolbar's); the name opens the grid panel.
    private func weekStrip(_ calendar: ProfileCalendar, activeMonth: String) -> some View {
        ProfileCalendarMonthCard(
            calendar: calendar,
            revision: session.calendarRevision,
            activeMonth: activeMonth,
            selectedDay: session.selectedCalendarDay,
            onSelectMonth: { session.showCalendarMonth($0) },
            onJumpToday: { session.showCalendarToday() },
            onSelectDay: { date, _ in session.selectCalendarDay(date) },
            onOpenNextMonth: { session.showCalendarMonth($0) },
            onOpenNoDateYet: { session.calendarNoDateJumps += 1 },
            showsNavigation: false,
            monthStep: session.calendarMonthStep,
            weekOf: session.selectedCalendarDay ?? "\(activeMonth)-01",
            onTapTitle: onOpenMonths
        )
        .recordsSnapshotFrame("calendar-week")
    }
}
