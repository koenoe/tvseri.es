import Foundation

extension ProfileSession {
    // MARK: - Calendar

    public func loadCalendar(model: AppModel, force: Bool = false, joining: Bool = true) async {
        guard !isUnnamed else { return }
        boundModel = model
        if calendar == nil, let cached = model.stored(.profileCalendar(username: username)) {
            applyCalendar(cached)
        }
        if !force, calendar != nil, !isStale(.calendar, model: model) {
            return
        }
        let generation = model.profileStore.mutationGeneration
        loadingCalendar = true
        calendarError = nil
        defer { loadingCalendar = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCalendar(username: username), joining: joining)
            applyCalendar(fresh)
            seenGeneration[.calendar] = generation
        } catch {
            if calendar == nil {
                calendarError = error
            }
        }
    }

    func applyCalendar(_ fresh: ProfileCalendar) {
        calendar = fresh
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
}
