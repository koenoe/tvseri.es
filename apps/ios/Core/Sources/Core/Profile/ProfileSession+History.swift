import Foundation

extension ProfileSession {
    // MARK: - History

    public func loadHistory(
        model: AppModel,
        from: ProfileWatchSource? = nil,
        clearSource: Bool = false,
        month: String? = nil,
        clearMonth: Bool = false,
        joining: Bool = true
    ) async {
        guard !isUnnamed, !memberGone else { return }
        boundModel = model
        if clearSource {
            historyFrom = nil
        } else if let from {
            historyFrom = from
        }
        if clearMonth {
            historyMonth = nil
        } else if let month {
            historyMonth = month
        }

        let asked = HistoryQuery(from: historyFrom, month: historyMonth)
        let screen = Screen<ProfileHistory>.profileHistory(
            username: username,
            from: asked.from,
            month: asked.month
        )
        if history == nil, let cached = model.stored(screen) {
            history = cached
            historyShown = asked
        }
        historyRequestID += 1
        let requestID = historyRequestID
        let generation = model.profileStore.mutationGeneration
        loadingMoreHistory = false
        historyMoreFailed = false
        clearFailure(.history) { historyError = nil }
        historyPickPending = history != nil && historyShown != asked
        defer {
            if requestID == historyRequestID { historyPickPending = false }
        }
        do throws(LoadError) {
            let fresh = try await model.load(screen, joining: joining)
            guard requestID == historyRequestID else { return }
            history = fresh
            historyShown = asked
            historyError = nil
            noteSeen(.history, generation: generation, model: model)
        } catch {
            if error.isCancellation { return }
            guard requestID == historyRequestID else { return }
            if noteGone(error) { return }
            // Nothing shown, or a pick whose diary isn't the one shown: the
            // page says it didn't load (the web's error boundary). A refresh
            // of the diary shown keeps it.
            if history == nil || historyShown != asked {
                historyError = error
            }
        }
    }

    /// Came from: the diary of one source, or of everything (nil).
    public func showHistory(from source: ProfileWatchSource?, model: AppModel) async {
        if let source {
            await loadHistory(model: model, from: source)
        } else {
            await loadHistory(model: model, clearSource: true)
        }
    }

    /// Jump to month: the diary from that month back, or from the newest (nil).
    public func jumpHistory(to month: String?, model: AppModel) async {
        if let month {
            await loadHistory(model: model, month: month)
        } else {
            await loadHistory(model: model, clearMonth: true)
        }
    }

    /// The History index's picked month: the one jumped to, else the newest.
    public var historyIndexMonth: String? {
        historyMonth ?? history?.jump.newestMonth
    }

    /// A month picked in the History index: the newest reads the diary from
    /// the top again, any other from that month back.
    public func pickHistoryMonth(_ key: String, model: AppModel) async {
        await jumpHistory(to: key == history?.jump.newestMonth ? nil : key, model: model)
    }

    /// Load older, and its Try again: the next page of the diary shown,
    /// read with that diary's own query, never a pick still reading or one
    /// that failed.
    public func loadMoreHistory(model: AppModel) async {
        boundModel = model
        guard let current = history, let nextCursor = current.nextCursor, !loadingMoreHistory else { return }
        let requestID = historyRequestID
        let shown = historyShown ?? HistoryQuery(from: historyFrom, month: historyMonth)
        loadingMoreHistory = true
        defer {
            if requestID == historyRequestID { loadingMoreHistory = false }
        }
        let screen = Screen<ProfileHistory>.profileHistory(
            username: username,
            from: shown.from,
            month: shown.month,
            cursor: nextCursor
        )
        do throws(LoadError) {
            let page = try await model.load(screen)
            // A new source or month loaded meanwhile: this page is the old one's.
            guard requestID == historyRequestID, let current = history else { return }
            history = Self.mergeHistory(existing: current, nextPage: page)
            historyMoreFailed = false
        } catch {
            // The rows stay; the page says the next one didn't load.
            guard !error.isCancellation, requestID == historyRequestID else { return }
            historyMoreFailed = true
        }
    }

    private static func mergeHistory(existing: ProfileHistory, nextPage: ProfileHistory) -> ProfileHistory {
        var merged = existing
        for incomingMonth in nextPage.months {
            if let monthIndex = merged.months.firstIndex(where: { $0.key == incomingMonth.key }) {
                var targetMonth = merged.months[monthIndex]
                for incomingDay in incomingMonth.days {
                    if let dayIndex = targetMonth.days.firstIndex(where: { $0.key == incomingDay.key }) {
                        for incomingRow in incomingDay.rows {
                            let rows = targetMonth.days[dayIndex].rows
                            if let rowIndex = rows.firstIndex(where: { $0.id == incomingRow.id }) {
                                // The page boundary split this series' day: one row, both halves.
                                targetMonth.days[dayIndex].rows[rowIndex] = rows[rowIndex].merging(incomingRow)
                            } else {
                                targetMonth.days[dayIndex].rows.append(incomingRow)
                            }
                        }
                    } else {
                        targetMonth.days.append(incomingDay)
                    }
                }
                merged.months[monthIndex] = targetMonth
            } else {
                merged.months.append(incomingMonth)
            }
        }
        merged.nextCursor = nextPage.nextCursor
        // The server says it on the last page alone.
        merged.undatedLine = nextPage.undatedLine
        return merged
    }
}

/// A diary's query: Came from and the month jumped to.
struct HistoryQuery: Equatable {
    let from: ProfileWatchSource?
    let month: String?
}
