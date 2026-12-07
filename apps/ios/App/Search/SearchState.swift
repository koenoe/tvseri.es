import Core
import Foundation
import SwiftUI

/// Drives the Search overlay (`Search-redesign.dc.html`): debounced public
/// `/api/app/search` queries, 250 ms static-ghost gate for a first query,
/// 50% stale dim while refining, 100-character cap, per-device Recent chips
/// (last four opened series) and Back-to-Search continuity.
@Observable
@MainActor
final class SearchState {
    struct RecentSeries: Codable, Equatable, Identifiable, Sendable {
        let id: Int
        let title: String
        let poster: String
        let year: String
    }

    static let maxQueryLength = 100
    private static let recentKey = "searchRecentSeries"
    private static let maxRecent = 4

    var isOpen = false
    var shouldFocusOnOpen = true
    var query = ""
    var results: SearchResults?
    var isShowingGhosts = false
    var isStale = false
    var failedQuery: String?
    var recent: [RecentSeries] = []

    /// Set when a result is opened so returning to the tab's prior stack depth
    /// brings the card back with its query and results intact (keyboard down).
    private(set) var returnTarget: (tab: AppTab, depth: Int)?

    private var searchTask: Task<Void, Never>?
    private var ghostTask: Task<Void, Never>?
    private var lastSubmitted = ""
    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        recent = Self.loadRecent(from: defaults)
    }

    func open(focus: Bool = true) {
        shouldFocusOnOpen = focus
        returnTarget = nil
        isOpen = true
    }

    func toggle() {
        if isOpen {
            close()
        } else {
            open(focus: true)
        }
    }

    func close() {
        isOpen = false
        returnTarget = nil
        cancelTasks()
    }

    /// Drops the search when switching tabs, as leaving the page does on web.
    func dropForTabSwitch() {
        isOpen = false
        returnTarget = nil
        cancelTasks()
    }

    func updateQuery(_ raw: String, model: AppModel) {
        let clamped = raw.count > Self.maxQueryLength ? String(raw.prefix(Self.maxQueryLength)) : raw
        if clamped != query {
            query = clamped
        }
        let trimmed = clamped.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            cancelTasks()
            lastSubmitted = ""
            results = nil
            isShowingGhosts = false
            isStale = false
            failedQuery = nil
            return
        }
        guard trimmed != lastSubmitted || failedQuery != nil else { return }
        scheduleSearch(for: trimmed, immediate: false, model: model)
    }

    func submitImmediately(model: AppModel) {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        scheduleSearch(for: trimmed, immediate: true, model: model)
    }

    func retry(model: AppModel) {
        let trimmed = (failedQuery ?? query).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        failedQuery = nil
        scheduleSearch(for: trimmed, immediate: true, model: model)
    }

    func clear() {
        cancelTasks()
        query = ""
        lastSubmitted = ""
        results = nil
        isShowingGhosts = false
        isStale = false
        failedQuery = nil
    }

    func recordOpened(id: Int, title: String, poster: String, year: String, from tab: AppTab, priorDepth: Int) {
        var next = recent.filter { $0.id != id }
        next.insert(RecentSeries(id: id, title: title, poster: poster, year: year), at: 0)
        if next.count > Self.maxRecent {
            next = Array(next.prefix(Self.maxRecent))
        }
        recent = next
        Self.saveRecent(next, to: defaults)

        // Close overlay while pushing the series; remember where to come back.
        isOpen = false
        shouldFocusOnOpen = false
        returnTarget = (tab: tab, depth: priorDepth)
    }

    /// Re-presents the search card (keyboard down) when Back returns the user
    /// to the exact tab and stack depth from which they opened a result.
    func handleStackChange(tab: AppTab, depth: Int) {
        guard let target = returnTarget, target.tab == tab, depth <= target.depth else { return }
        returnTarget = nil
        shouldFocusOnOpen = false
        isOpen = true
    }

    private func scheduleSearch(for trimmed: String, immediate: Bool, model: AppModel) {
        cancelTasks()
        let hasExisting = results != nil && !(results?.series.isEmpty ?? true && results?.people.isEmpty ?? true)
        if hasExisting {
            isStale = true
            isShowingGhosts = false
        } else {
            isStale = false
            ghostTask = Task { [weak self] in
                try? await Task.sleep(for: .milliseconds(250))
                guard !Task.isCancelled, let self else { return }
                if self.results == nil && self.failedQuery == nil {
                    self.isShowingGhosts = true
                }
            }
        }

        searchTask = Task { [weak self] in
            if !immediate {
                try? await Task.sleep(for: .milliseconds(150))
                guard !Task.isCancelled else { return }
            }
            guard let self else { return }
            self.lastSubmitted = trimmed
            do {
                let answer = try await model.search(trimmed)
                guard !Task.isCancelled else { return }
                self.ghostTask?.cancel()
                self.results = answer
                self.isShowingGhosts = false
                self.isStale = false
                self.failedQuery = nil
                self.announce(answer)
            } catch {
                guard !Task.isCancelled else { return }
                self.ghostTask?.cancel()
                self.isShowingGhosts = false
                self.isStale = false
                self.failedQuery = trimmed
                AccessibilityNotification.Announcement(String(localized: .searchFailed(trimmed))).post()
            }
        }
    }

    private func cancelTasks() {
        searchTask?.cancel()
        searchTask = nil
        ghostTask?.cancel()
        ghostTask = nil
    }

    private func announce(_ answer: SearchResults) {
        if let status = answer.status, !status.isEmpty {
            AccessibilityNotification.Announcement(status).post()
            return
        }
        var parts: [String] = []
        if !answer.series.isEmpty {
            parts.append("\(answer.series.count) \(answer.series.count == 1 ? "series" : "series")")
        }
        if !answer.people.isEmpty {
            parts.append("\(answer.people.count) \(answer.people.count == 1 ? "person" : "people")")
        }
        if !parts.isEmpty {
            AccessibilityNotification.Announcement(parts.joined(separator: ", ")).post()
        }
    }

    private static func loadRecent(from defaults: UserDefaults) -> [RecentSeries] {
        guard let data = defaults.data(forKey: recentKey),
              let decoded = try? JSONDecoder().decode([RecentSeries].self, from: data) else {
            return []
        }
        return Array(decoded.prefix(maxRecent))
    }

    private static func saveRecent(_ items: [RecentSeries], to defaults: UserDefaults) {
        guard let data = try? JSONEncoder().encode(items) else { return }
        defaults.set(data, forKey: recentKey)
    }
}
