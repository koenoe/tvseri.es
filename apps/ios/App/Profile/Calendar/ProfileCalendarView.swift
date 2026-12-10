import Core
import SwiftUI

/// Profile Calendar screen (`CalendarPage` + `CalendarView` + `NoDateYet`)
/// with 3-pose poster-stack cells, half-aware Open Wide `380 pt` day popover,
/// Closed card / Held Tall sheet day overlay, and grouped `No date yet` panel.
struct ProfileCalendarView: View {
    @Bindable var session: ProfileSession
    var onSelectSection: (YouSection) -> Void = { _ in }
    var onOpenDay: (String, CGRect) -> Void = { _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        if session.calendar == nil, session.calendarError != nil, !session.loadingCalendar {
            RetryLine(message: "Calendar didn’t load.") {
                Task { await session.loadCalendar(model: model, force: true) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            // One tree: this month's real grid on a placeholder answer until
            // the calendar lands. Each block pulses itself.
            let loading = session.calendar == nil
            content(session.calendar ?? Self.placeholder, loading: loading)
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    /// Built once: its month is today's.
    private static let placeholder = ProfileCalendar.placeholder()

    @ViewBuilder
    private func content(_ calendar: ProfileCalendar, loading: Bool) -> some View {
        let nothing = calendar.days.isEmpty && calendar.noDateYet.total == 0
        VStack(alignment: .leading, spacing: Spacing.s24) {
            if kitWide, !nothing {
                ProfileSectionHead(
                    title: "Calendar",
                    trailing: {
                        if !calendar.summary.isEmpty {
                            // `SubpageHeader`: `text-[14px] leading-5`.
                            Text(calendar.summary)
                                .kitFont(.bodySm, lineHeight: 20)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    }
                )
            }

            if nothing {
                ProfileCalendarEmpty(isOwner: calendar.isOwner, username: calendar.username) {
                    onSelectSection(.library)
                }
            } else {
                let activeMonth = session.selectedCalendarMonth ?? calendar.months.first?.key ?? ""
                ProfileCalendarMonthCard(
                    calendar: calendar,
                    revision: session.calendarRevision,
                    activeMonth: activeMonth,
                    selectedDay: session.selectedCalendarDay,
                    onSelectMonth: { key in
                        session.selectedCalendarMonth = key
                        session.selectedCalendarDay = nil
                    },
                    onJumpToday: {
                        session.showCalendarToday()
                        // The shell opens today's card only when something airs.
                        if calendar.days.contains(where: { $0.date == calendar.today }) {
                            onOpenDay(calendar.today, .zero)
                        } else {
                            session.selectedCalendarDay = nil
                        }
                    },
                    onSelectDay: { date, frame in
                        session.selectedCalendarDay = date
                        onOpenDay(date, frame)
                    },
                    onOpenNextMonth: { key in
                        session.selectedCalendarMonth = key
                        session.selectedCalendarDay = nil
                    }
                )
                .ghostPulse(loading)
                .recordsSnapshotFrame("calendar-month")

                if calendar.noDateYet.total > 0 {
                    ProfileCalendarNoDateYet(noDateYet: calendar.noDateYet)
                        .ghostPulse(loading)
                        .recordsSnapshotFrame("calendar-nodate")
                }
            }
        }
        .padding(.horizontal, Spacing.page)
    }
}
