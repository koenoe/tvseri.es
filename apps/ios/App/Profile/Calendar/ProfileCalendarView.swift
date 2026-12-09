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
        if session.calendar == nil, session.calendarError != nil {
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
                            Text(calendar.summary)
                                .kitFont(.meta)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    }
                )
            }

            if nothing {
                emptyView(isOwner: calendar.isOwner, username: calendar.username)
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
                        let todayMonth = String(calendar.today.prefix(7))
                        if calendar.months.contains(where: { $0.key == todayMonth }) {
                            session.selectedCalendarMonth = todayMonth
                        } else if let first = calendar.months.first?.key {
                            session.selectedCalendarMonth = first
                        }
                        if calendar.days.contains(where: { $0.date == calendar.today }) {
                            session.selectedCalendarDay = calendar.today
                            onOpenDay(calendar.today, .zero)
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

    private func emptyView(isOwner: Bool, username: String) -> some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let who = isOwner
            ? "a series you watch, save or finish"
            : "a series \(username) watches, saves or finishes"
        let buttonTitle = isOwner ? "Your library" : "@\(username)’s library"

        return VStack(alignment: .leading, spacing: Spacing.s12) {
            ZStack {
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.06))
                GlyphIcon(glyph: .calendar22, size: 18)
                    .foregroundStyle(.white.opacity(0.75))
            }
            .frame(width: 40, height: 40)

            Text("Nothing coming up yet")
                .kitFont(.title3)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)

            Text("When \(who) gets a new episode or season, its date shows on this calendar. Renewed series without a date wait under it.")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.72))

            Button {
                onSelectSection(.library)
            } label: {
                HStack(spacing: Spacing.s6) {
                    Text(buttonTitle)
                    GlyphIcon(glyph: .chevronRight16, size: 13)
                }
            }
            .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(pose == .closed ? Spacing.s20 : Spacing.s24 + Spacing.s4)
        .background(.black.opacity(0.22), in: shape)
    }
}
