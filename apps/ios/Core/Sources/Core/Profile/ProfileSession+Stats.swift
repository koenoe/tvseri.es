import Foundation

extension ProfileSession {
    // MARK: - Stats

    public func loadStats(year: Int? = nil, model: AppModel, force: Bool = false, joining: Bool = true) async {
        guard !isUnnamed else { return }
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
        statsErrors[targetYear] = nil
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
            if statsByYear[targetYear] == nil {
                statsErrors[targetYear] = error
            }
        }
    }

    func storeStats(_ fresh: ProfileStats) {
        statsByYear[fresh.year] = fresh
        statsErrors[fresh.year] = nil
        if fresh.isCurrentYear {
            currentYear = fresh.year
        }
    }
}
