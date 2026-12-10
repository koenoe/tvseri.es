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
        if !force, statsByYear[targetYear] != nil,
           seenStatsGeneration[targetYear] == model.profileStore.mutationGeneration {
            return
        }
        let generation = model.profileStore.mutationGeneration
        statsRequestID += 1
        let requestID = statsRequestID
        loadingStats = true
        clearFailure(.stats) { statsErrors[targetYear] = nil }
        defer {
            if requestID == statsRequestID {
                loadingStats = false
            }
        }
        do throws(LoadError) {
            // Kept under its own year even when another year was picked meanwhile.
            storeStats(try await model.load(screen, joining: joining))
            seenStatsGeneration[targetYear] = generation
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

    func storeStats(_ fresh: ProfileStats) {
        statsByYear[fresh.year] = fresh
        statsErrors[fresh.year] = nil
        if fresh.isCurrentYear {
            currentYear = fresh.year
        }
    }
}
