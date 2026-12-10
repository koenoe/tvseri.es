import Core
import Foundation
import SwiftUI

/// Thin App-layer adapter around `Core.SearchSession` (`Search-redesign.dc.html`):
/// owns only the UI presentation flags (`isOpen`, `shouldFocusOnOpen`),
/// tab/stack Back return target, and VoiceOver `AccessibilityNotification`
/// announcements. All query normalization, caching, debounce/ghost/stale timers,
/// `@handle` routing, and scoped recent persistence live in `Core.SearchSession`.
@Observable
@MainActor
final class SearchState {
    typealias RecentSeries = SearchRecentSeries
    static var maxQueryLength: Int { SearchSession.maxQueryLength }

    let session: SearchSession
    var isOpen = false
    var shouldFocusOnOpen = true

    /// Set when a typed search's result is opened, so Back to the tab's prior
    /// stack depth restores the query and results with the keyboard up. Any
    /// tab selection clears it (`close()`): reselecting the current tab pops
    /// its stack to root, which `handleStackChange` can't tell from Back.
    private(set) var returnTarget: (tab: AppTab, depth: Int, query: String)?

    init(defaults: UserDefaults = .standard) {
        let session = SearchSession(defaults: defaults)
        self.session = session
        session.onSearchResults = { [weak session] answer in
            let count = session?.members.count ?? 0
            if let announcement = SearchSession.announcement(for: answer, memberCount: count) {
                AccessibilityNotification.Announcement(announcement).post()
            }
        }
        session.onSearchFailed = { displayQuery in
            AccessibilityNotification.Announcement(String(localized: .searchFailed(displayQuery))).post()
        }
    }

    // MARK: - Forwarded session state

    var query: String {
        get { session.query }
        set { session.query = newValue }
    }

    var results: SearchResults? { session.results }
    var members: [SearchMe.MemberResult] { session.members }
    var isShowingGhosts: Bool { session.isShowingGhosts }
    var isStale: Bool { session.isStale }
    var failedQuery: String? { session.failedQuery }
    var recent: [SearchRecentSeries] { session.recent }
    var effectiveQueryEmpty: Bool { session.effectiveQueryEmpty }
    var showsRecents: Bool { session.showsRecents }
    var topSeriesResult: SearchResults.SeriesResult? { session.topSeriesResult }

    static func normalizedKey(_ raw: String) -> String {
        SearchSession.normalizedKey(raw)
    }

    // MARK: - Presentation & navigation lifecycle

    func syncAuthScope(signedIn: Bool) {
        session.syncAuthScope(signedIn: signedIn)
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

    /// Web parity: dismissing Search forgets the query/results session and the
    /// Back return. Also what selecting any tab does, the current one included,
    /// as leaving the page does on web.
    func close() {
        isOpen = false
        returnTarget = nil
        session.clear()
    }

    func updateQuery(_ raw: String, model: AppModel) {
        session.updateQuery(raw, model: model)
    }

    func submitImmediately(model: AppModel, openTopOnArrive: Bool = false) {
        session.submitImmediately(model: model, openTopOnArrive: openTopOnArrive)
    }

    func retry(model: AppModel) {
        session.retry(model: model)
    }

    func clear() {
        session.clear()
    }

    func recordOpened(id: Int, title: String, poster: String, year: String, from tab: AppTab, priorDepth: Int) {
        session.recordRecent(id: id, title: title, poster: poster, year: year)
        leave(for: tab, priorDepth: priorDepth)
    }

    /// A result pushed on `tab`'s stack (a series, a member's Library):
    /// Search closes, and Back to `priorDepth` brings it back with its query.
    func leave(for tab: AppTab, priorDepth: Int) {
        let snapshotQuery = session.query
        // Snapshot the active query, then clear the active search session and
        // close the overlay while pushing the result's page.
        let trimmed = snapshotQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        session.clear()
        isOpen = false
        shouldFocusOnOpen = false
        returnTarget = trimmed.isEmpty ? nil : (tab: tab, depth: priorDepth, query: snapshotQuery)
    }

    /// Re-presents the search card with the keyboard focused and restores any
    /// snapshotted non-empty query when Back returns the user to the exact tab
    /// and stack depth from which they opened a result.
    func handleStackChange(tab: AppTab, depth: Int, model: AppModel? = nil) {
        guard let target = returnTarget, target.tab == tab, depth <= target.depth else { return }
        let snapshotQuery = target.query
        returnTarget = nil
        shouldFocusOnOpen = true
        if !snapshotQuery.isEmpty, let model {
            session.updateQuery(snapshotQuery, model: model)
        }
        isOpen = true
    }
}

private struct OpenSearchWithQueryKey: EnvironmentKey {
    static let defaultValue: (@MainActor @Sendable (String) -> Void)? = nil
}

extension EnvironmentValues {
    /// Opens the shell Search overlay prefilled with an initial query (e.g. `"@"` for "Find people").
    var openSearchWithQuery: (@MainActor @Sendable (String) -> Void)? {
        get { self[OpenSearchWithQueryKey.self] }
        set { self[OpenSearchWithQueryKey.self] = newValue }
    }
}
