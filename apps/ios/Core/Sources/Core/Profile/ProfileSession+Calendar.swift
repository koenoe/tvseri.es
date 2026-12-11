import Foundation

extension ProfileSession {
    // MARK: - Calendar

    public func loadCalendar(model: AppModel, force: Bool = false, joining: Bool = true) async {
        guard !isUnnamed, !memberGone else { return }
        boundModel = model
        if calendar == nil, let cached = model.stored(.profileCalendar(username: username, region: region)) {
            applyCalendar(cached)
        }
        if !force, calendar != nil, !isStale(.calendar, model: model) {
            return
        }
        let generation = model.profileStore.mutationGeneration
        loadingCalendar = true
        clearFailure(.calendar) { calendarError = nil }
        defer { loadingCalendar = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCalendar(username: username, region: region), joining: joining)
            applyCalendar(fresh)
            noteSeen(.calendar, generation: generation, model: model)
        } catch {
            if error.isCancellation { return }
            if noteGone(error) { return }
            if calendar == nil {
                calendarError = error
            }
        }
    }

    func applyCalendar(_ fresh: ProfileCalendar) {
        calendar = fresh
        calendarError = nil
        calendarRevision &+= 1
        if selectedCalendarMonth == nil || !fresh.months.contains(where: { $0.key == selectedCalendarMonth }) {
            let todayMonth = String(fresh.today.prefix(7))
            if fresh.months.contains(where: { $0.key == todayMonth }) {
                selectedCalendarMonth = todayMonth
            } else {
                selectedCalendarMonth = fresh.months.first?.key
            }
        }
    }

    // MARK: - Selection

    /// Whether the toolbar's ‹ (-1) or › (+1) has a month to step to.
    public func canStepCalendarMonth(by delta: Int) -> Bool {
        guard let months = calendar?.months, let current = calendarMonthIndex else { return false }
        return months.indices.contains(current + delta)
    }

    /// The toolbar's ‹ ›: the month before or after, opened on its day.
    public func stepCalendarMonth(by delta: Int) {
        guard canStepCalendarMonth(by: delta), let months = calendar?.months, let current = calendarMonthIndex else {
            return
        }
        showCalendarMonth(months[current + delta].key)
    }

    /// Shows a month on the day it opens on: today in today's month, else
    /// its first dated day, else none (as the web's Calendar steps).
    public func showCalendarMonth(_ key: String) {
        selectedCalendarMonth = key
        selectedCalendarDay = calendar.flatMap { Self.openingDay(of: key, in: $0) }
    }

    /// A picked day: its month comes with it (the week strip and the month
    /// sheet can pick a day in the month before or after).
    public func selectCalendarDay(_ iso: String) {
        let month = String(iso.prefix(7))
        if calendar?.months.contains(where: { $0.key == month }) ?? false {
            selectedCalendarMonth = month
        }
        selectedCalendarDay = iso
    }

    /// A day tapped in the month: picked, and its list asked into view.
    public func revealCalendarDay(_ iso: String) {
        selectCalendarDay(iso)
        calendarDayReveals &+= 1
    }

    /// Today, or the window's first month when today falls before it; its
    /// day's list asked into view, as a tapped day's.
    public func showCalendarToday() {
        guard let calendar, let month = Self.todayMonth(in: calendar) else { return }
        showCalendarMonth(month)
        calendarDayReveals &+= 1
    }

    /// Whether the toolbar's Today would change what shows: off on today's
    /// month, and, where a day shows under it (`pickedDayShows`: the week
    /// strip, the compact month), with today's day picked. Off before an
    /// answer.
    public func canShowCalendarToday(pickedDayShows: Bool) -> Bool {
        guard let calendar, let month = Self.todayMonth(in: calendar) else { return false }
        guard selectedCalendarMonth == month else { return true }
        return pickedDayShows && selectedCalendarDay != Self.openingDay(of: month, in: calendar)
    }

    private static func todayMonth(in calendar: ProfileCalendar) -> String? {
        let todayMonth = String(calendar.today.prefix(7))
        return calendar.months.contains(where: { $0.key == todayMonth }) ? todayMonth : calendar.months.first?.key
    }

    /// The Library's Calendar always shows a day under its grid: the month's
    /// opening day until one is picked.
    public func openCalendarDayIfNone() {
        guard selectedCalendarDay == nil, let month = selectedCalendarMonth else { return }
        showCalendarMonth(month)
    }

    /// Monday to Sunday around `iso` (`yyyy-MM-dd`), as the closed week strip draws it.
    public nonisolated static func calendarWeek(containing iso: String) -> [String] {
        let parts = iso.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3,
              let date = gregorian.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
        else { return [] }
        let weekday = gregorian.component(.weekday, from: date) // 1 = Sunday
        let fromMonday = (weekday + 5) % 7
        return (0..<7).compactMap { offset in
            gregorian.date(byAdding: .day, value: offset - fromMonday, to: date).map { day in
                let c = gregorian.dateComponents([.year, .month, .day], from: day)
                return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
            }
        }
    }

    private var calendarMonthIndex: Int? {
        guard let calendar else { return nil }
        let key = selectedCalendarMonth ?? calendar.months.first?.key
        return calendar.months.firstIndex { $0.key == key }
    }

    private static func openingDay(of month: String, in calendar: ProfileCalendar) -> String? {
        if calendar.today.hasPrefix(month) { return calendar.today }
        return calendar.days.first { $0.date.hasPrefix(month) }?.date
    }

    private nonisolated static let gregorian: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC") ?? .gmt
        return calendar
    }()
}
