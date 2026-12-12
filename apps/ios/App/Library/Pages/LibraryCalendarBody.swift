import Core
import SwiftUI

/// The Calendar page's content in its form (`LibraryCalendarForm`): the web's
/// desktop month, or the compact month and the picked day; then the series
/// without a date yet. The month's name opens the months sheet.
struct LibraryCalendarBody: View {
    @Bindable var session: ProfileSession
    let form: LibraryCalendarForm
    var onOpenLibrary: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// Built once: its month is today's.
    private static let placeholder = ProfileCalendar.placeholder()
    private static let noDateID = "calendar-nodate"
    private static let dayID = "calendar-day"

    @State private var dayVisibility = DayVisibility()

    var body: some View {
        let calendar = session.calendar ?? Self.placeholder
        let loading = session.calendar == nil
        let activeMonth = session.selectedCalendarMonth ?? calendar.months.first?.key ?? ""

        ScrollViewReader { proxy in
            VStack(alignment: .leading, spacing: Spacing.s24) {
                // The page's name is its own title only: the sidebar never
                // repeats it.
                LibraryPageTitle(title: "Calendar", summary: "")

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
            // The months sheet's "No date yet".
            .onChange(of: session.calendarNoDateJumps) { _, _ in
                jump(to: Self.noDateID, proxy)
            }
            .onChange(of: session.calendarDayReveals) { _, _ in
                revealDay(proxy, calendar: calendar)
            }
        }
        // The compact month always shows a day under it; the month form
        // opens one only as its popover.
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

    private func pickDayIfNeeded() {
        if form != .month { session.openCalendarDayIfNone() }
    }

    private func jump(to id: String, _ proxy: ScrollViewProxy) {
        withAnimation(reduceMotion ? nil : .snappy) {
            proxy.scrollTo(id, anchor: .top)
        }
    }

    /// In the compact form the picked day's list sits under the month, often
    /// below the screen, so a day's tap or Today seemed to do nothing (owner
    /// on the Duo, 11 Dec: closed, then open wide beside the sidebar): the
    /// page brings the list up under the bar unless it already shows whole,
    /// in any pose, and VoiceOver hears the day. The month form opens a day
    /// as its popover instead.
    private func revealDay(_ proxy: ScrollViewProxy, calendar: ProfileCalendar) {
        guard form == .compact, let selected = session.selectedCalendarDay else { return }
        if !dayVisibility.isWhole { jump(to: Self.dayID, proxy) }
        AccessibilityNotification.Announcement(LibraryCalendarDay.announcement(for: selected, in: calendar)).post()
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
                    .id(Self.dayID)
                    // Read only when a reveal asks, so it never redraws the page.
                    .onScrollVisibilityChange(threshold: 0.98) { dayVisibility.isWhole = $0 }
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

    /// The web's desktop month: poster cells, the legend (‹ › are the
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
            onSelectDay: { date, frame in presenter.openCalendarDay(date: date, frame: frame) },
            onOpenNextMonth: { session.showCalendarMonth($0) },
            onOpenNoDateYet: { session.calendarNoDateJumps += 1 },
            monthStep: session.calendarMonthStep
        )
        // The web's desktop cells at any pose wide enough for them.
        .environment(\.pose, .wide)
        .environment(\.kitWide, true)
        .recordsSnapshotFrame("calendar-month")
    }

    /// The month in the closed display's cells, as the web draws it at this
    /// width, with the summary the header open wide always has, except
    /// closed, where it took a line the outer display can't spare (owner on
    /// the Duo, 11 Dec); VoiceOver still hears it with the month's name.
    private func compactMonth(_ calendar: ProfileCalendar, activeMonth: String) -> some View {
        ProfileCalendarMonthCard(
            calendar: calendar,
            revision: session.calendarRevision,
            activeMonth: activeMonth,
            selectedDay: session.selectedCalendarDay,
            onSelectMonth: { session.showCalendarMonth($0) },
            onSelectDay: { date, _ in session.revealCalendarDay(date) },
            onOpenNextMonth: { session.showCalendarMonth($0) },
            onOpenNoDateYet: { session.calendarNoDateJumps += 1 },
            monthStep: session.calendarMonthStep,
            showsSummary: pose != .closed
        )
        .environment(\.pose, .closed)
        .environment(\.kitWide, false)
        .recordsSnapshotFrame("calendar-month")
    }
}

/// Whether the picked day's list shows whole: a reference the scroll writes
/// and only a reveal reads, so a scroll never redraws the page.
@MainActor
private final class DayVisibility {
    var isWhole = false
}
