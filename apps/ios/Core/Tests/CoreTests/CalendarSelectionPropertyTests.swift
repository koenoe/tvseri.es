@testable import Core
import Foundation
import Testing

/// The Library Calendar's selection over generated runs of month steps,
/// month picks, day taps and Today.
@MainActor
struct CalendarSelectionPropertyTests {
    /// d98dc7e2e, 34148664e: a tapped day "seemed to do nothing", its list
    /// below the screen. de3dcb2f8: Today turned off once today was picked,
    /// though it still brought the day's list back. Whatever came before: a
    /// day tap and Today each pick their day and ask its list into view once, a
    /// month step or pick never does; Today always lands on today's month;
    /// the shown month is always one of the calendar's; ‹ › are on exactly
    /// when there's a month that way.
    @Test func aDayTapAndTodayAlwaysBringTheDayIntoViewAndAStepNever() throws {
        let calendar = try JSONDecoder().decode(ProfileCalendar.self, from: Contract.data("app/profile-calendar/owner.json"))
        let months = calendar.months.map(\.key)
        let days = calendar.days.map(\.date)
        try #require(months.count >= 2 && !days.isEmpty)
        let todayMonth = months.contains(String(calendar.today.prefix(7))) ? String(calendar.today.prefix(7)) : months[0]
        var random = SeededGenerator(seed: 0xD98D_C7E2)
        for run in 0..<200 {
            let session = ProfileSession(username: "alex", region: "GB")
            session.applyCalendar(calendar)
            for step in 0..<30 {
                let label = "run \(run) step \(step)"
                let reveals = session.calendarDayReveals
                let action = Int.random(in: 0..<5, using: &random)
                switch action {
                case 0:
                    let delta = random.pick([-1, 1])
                    let index = months.firstIndex(of: session.selectedCalendarMonth ?? "")
                    #expect(session.canStepCalendarMonth(by: delta) == (index.map { months.indices.contains($0 + delta) } ?? false), "\(label): ‹ › by \(delta)")
                    session.stepCalendarMonth(by: delta)
                case 1:
                    session.showCalendarMonth(random.pick(months))
                case 2, 3:
                    let day = random.pick(days)
                    if action == 2 { session.revealCalendarDay(day) } else { session.selectCalendarDay(day) }
                    #expect(session.selectedCalendarDay == day, "\(label): \(day) isn't the picked day")
                default:
                    session.showCalendarToday()
                    #expect(session.selectedCalendarMonth == todayMonth, "\(label): Today showed \(String(describing: session.selectedCalendarMonth))")
                    #expect(session.selectedCalendarDay == calendar.today, "\(label): Today picked another day")
                }
                let asked = action == 2 || action == 4 ? 1 : 0
                #expect(session.calendarDayReveals == reveals + asked, "\(label): action \(action) asked \(session.calendarDayReveals - reveals) times")
                #expect(months.contains(session.selectedCalendarMonth ?? ""), "\(label): shows \(String(describing: session.selectedCalendarMonth))")
            }
        }
    }
}
