import Core
import SwiftUI

/// The Calendar page's content: title and month summary, the picked day's
/// week strip (closed and held tall; its title opens the month panel), the
/// picked day, and the series without a date yet.
struct LibraryCalendarBody: View {
    @Bindable var session: ProfileSession
    var onOpenMonths: () -> Void
    var onOpenLibrary: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter

    /// Built once: its month is today's.
    private static let placeholder = ProfileCalendar.placeholder()

    var body: some View {
        let calendar = session.calendar ?? Self.placeholder
        let loading = session.calendar == nil
        let activeMonth = session.selectedCalendarMonth ?? calendar.months.first?.key ?? ""
        let month = calendar.months.first { $0.key == activeMonth }

        VStack(alignment: .leading, spacing: Spacing.s24) {
            LibraryPageTitle(title: "Calendar", summary: loading ? "" : (month?.summary ?? calendar.summary))

            if session.calendar == nil, session.calendarError != nil, !session.loadingCalendar {
                RetryLine(message: "Calendar didn’t load.") {
                    Task { await session.loadCalendar(model: model, force: true) }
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
        .onChange(of: session.calendarRevision, initial: true) { _, _ in
            session.openCalendarDayIfNone()
        }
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

    private func content(_ calendar: ProfileCalendar, activeMonth: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileCalendarMonthCard(
                calendar: calendar,
                revision: session.calendarRevision,
                activeMonth: activeMonth,
                selectedDay: session.selectedCalendarDay,
                onSelectMonth: { session.showCalendarMonth($0) },
                onJumpToday: { session.showCalendarToday() },
                onSelectDay: { date, _ in session.selectCalendarDay(date) },
                onOpenNextMonth: { session.showCalendarMonth($0) },
                showsNavigation: false,
                weekOf: session.selectedCalendarDay ?? "\(activeMonth)-01",
                onTapTitle: onOpenMonths
            )
            .recordsSnapshotFrame("calendar-week")

            LibraryCalendarDay(session: session, calendar: calendar)

            if calendar.noDateYet.total > 0 {
                ProfileCalendarNoDateYet(noDateYet: calendar.noDateYet)
                    .recordsSnapshotFrame("calendar-nodate")
            }
        }
        .padding(.horizontal, Spacing.page)
    }
}
