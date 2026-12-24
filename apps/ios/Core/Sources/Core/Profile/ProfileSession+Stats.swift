import Foundation

extension ProfileSession {
    // MARK: - Stats

    public func loadStats(year: Int? = nil, model: AppModel, force: Bool = false, joining: Bool = true) async {
        guard !isUnnamed, !memberGone else { return }
        boundModel = model
        let targetYear = year ?? selectedStatsYear
        selectedStatsYear = targetYear
        let screen = Screen<ProfileStats>.profileStats(username: username, year: targetYear)
        if statsByYear[targetYear] == nil, let cached = model.stored(screen) {
            storeStats(cached)
        }
        // This year's changes with the day ("Average per day", this week).
        if !force, statsByYear[targetYear] != nil,
           !isStale(seenStats[targetYear], daily: targetYear >= currentYear, model: model) {
            return
        }
        let generation = model.profileStore.mutationGeneration
        clearFailure(.stats) { statsErrors[targetYear] = nil }
        do throws(LoadError) {
            // Kept under its own year even when another year was picked meanwhile.
            let fresh = try await model.load(screen, joining: joining)
            storeStats(fresh)
            // One with parts missing is asked for again on the next visit.
            if !fresh.degraded { seenStats[targetYear] = Seen(generation: generation, at: model.services.now()) }
        } catch {
            if error.isCancellation { return }
            // The route 404s for a year still to come too: only a year that
            // has begun says the member is gone.
            if targetYear <= currentYear, noteGone(error) { return }
            if statsByYear[targetYear] == nil {
                statsErrors[targetYear] = error
            }
        }
    }

    /// A year picked (the pills, the years sheet, the Years panel): the
    /// selected year at once, with no failure of an earlier try showing
    /// before this read starts (its ghosts from the first frame), then read.
    @discardableResult
    public func pickStatsYear(_ year: Int, model: AppModel) -> Task<Void, Never> {
        selectedStatsYear = year
        statsErrors[year] = nil
        return Task { await loadStats(year: year, model: model) }
    }

    /// An answer with parts missing never covers a whole one, as the screen
    /// loader has it on the device.
    func storeStats(_ fresh: ProfileStats) {
        if !fresh.degraded || statsByYear[fresh.year]?.degraded != false {
            statsByYear[fresh.year] = fresh
        }
        statsErrors[fresh.year] = nil
        if fresh.isCurrentYear {
            currentYear = fresh.year
        }
    }
}
