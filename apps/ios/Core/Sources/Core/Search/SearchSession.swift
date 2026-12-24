import Foundation
import Observation

/// One recently opened series chip stored in Search recents (last 4, scoped
/// separately for signed-out vs signed-in sessions).
public struct SearchRecentSeries: Codable, Equatable, Identifiable, Sendable {
    public let id: Int
    public let title: String
    public let poster: String
    public let year: String

    public init(id: Int, title: String, poster: String, year: String) {
        self.id = id
        self.title = title
        self.poster = poster
        self.year = year
    }
}

/// Core Search state machine (UI-agnostic, fully testable in `CoreTests`):
/// - Normalised queries (case + collapsed whitespace; lone "@" treated as empty)
/// - In-memory public & member query caches (backspacing/re-typing lands immediately)
/// - Debounce, stall dim, and single static-ghost timer per pending period
/// - Signed-in overlay via `/api/app/search/me`: the exact `@handle` member
/// - Signed-in/out scoped Recent series chips (last 4), with member recents
///   cleared as the session ends (`AppModel.signedOut()`).
@MainActor
@Observable
public final class SearchSession {
    public nonisolated static let maxQueryLength = 100
    public nonisolated static let maxRecent = 4
    public nonisolated static let cachedQueries = 50
    public nonisolated static let signedOutRecentKey = "searchRecentSeries"
    public nonisolated static let signedInRecentKey = "searchRecentSeries.member"

    public var query = ""
    public private(set) var results: SearchResults?
    public private(set) var members: [SearchMe.MemberResult] = []
    public private(set) var isShowingGhosts = false
    public private(set) var isStale = false
    public private(set) var failedQuery: String?
    public private(set) var recent: [SearchRecentSeries] = []

    /// Optional UI hooks (e.g. VoiceOver announcements & Enter-ahead open in the App adapter).
    @ObservationIgnored public var onSearchResults: ((SearchResults) -> Void)?
    @ObservationIgnored public var onSearchFailed: ((String) -> Void)?
    @ObservationIgnored public var onEnterAheadMatch: ((Top) -> Void)?

    @ObservationIgnored private var searchTask: Task<Void, Never>?
    @ObservationIgnored private var ghostTask: Task<Void, Never>?
    @ObservationIgnored private var staleTask: Task<Void, Never>?
    @ObservationIgnored private var lastSubmittedKey = ""
    @ObservationIgnored private var scheduledKey = ""
    @ObservationIgnored private var inFlightKey: String?
    @ObservationIgnored private var enterAheadKey: String?
    /// Typed queries' answers, for backspacing and re-typing: the last
    /// `cachedQueries`, so a long session's typing doesn't pile up.
    @ObservationIgnored private var cache = LRUCache<String, SearchResults>(capacity: SearchSession.cachedQueries)
    @ObservationIgnored private var memberCache = LRUCache<String, [SearchMe.MemberResult]>(capacity: SearchSession.cachedQueries)
    private var signedInScope = false
    @ObservationIgnored private let defaults: UserDefaults
    @ObservationIgnored private let debounce: Duration
    @ObservationIgnored private let ghostDelay: Duration
    @ObservationIgnored private let staleDelay: Duration

    public init(
        defaults: UserDefaults = .standard,
        debounce: Duration = .milliseconds(150),
        ghostDelay: Duration = .milliseconds(250),
        staleDelay: Duration = .milliseconds(250)
    ) {
        self.defaults = defaults
        self.debounce = debounce
        self.ghostDelay = ghostDelay
        self.staleDelay = staleDelay
        self.recent = Self.loadRecent(signedIn: false, from: defaults)
    }

    public nonisolated static func clearMemberRecent(from defaults: UserDefaults = .standard) {
        defaults.removeObject(forKey: signedInRecentKey)
    }

    /// Both scopes' recents: a demo launch starts without them.
    public nonisolated static func clearAllRecent(from defaults: UserDefaults = .standard) {
        defaults.removeObject(forKey: signedOutRecentKey)
        defaults.removeObject(forKey: signedInRecentKey)
    }

    /// Normalises a search query identically to web's `normalizeSearchQuery`
    /// and treats a lone `"@"` as empty so it never fires a request.
    public nonisolated static func normalizedKey(_ raw: String) -> String {
        let collapsed = raw
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .split(whereSeparator: \.isWhitespace)
            .joined(separator: " ")
            .lowercased()
        if collapsed.isEmpty || collapsed == "@" {
            return ""
        }
        return collapsed
    }

    /// Plain-English summary for VoiceOver when a search completes.
    public nonisolated static func announcement(for answer: SearchResults, memberCount: Int = 0) -> String? {
        if let status = answer.status, !status.isEmpty {
            return status
        }
        var parts: [String] = []
        if memberCount > 0 {
            parts.append("\(memberCount) \(memberCount == 1 ? "member" : "members")")
        }
        if !answer.series.isEmpty {
            parts.append("\(answer.series.count) series")
        }
        if !answer.people.isEmpty {
            parts.append("\(answer.people.count) \(answer.people.count == 1 ? "person" : "people")")
        }
        return parts.isEmpty ? nil : parts.joined(separator: ", ")
    }

    public var effectiveQueryEmpty: Bool {
        Self.normalizedKey(query).isEmpty
    }

    /// An `@` query signed out: members are found signed in only, so Search
    /// says that and asks nothing, never "Nothing for …" (the web's
    /// `needsSignIn`).
    public var asksSignIn: Bool {
        !signedInScope && Self.normalizedKey(query).hasPrefix("@")
    }

    /// Keeps Recent visible while typing until either results arrive or the
    /// ghost timer switches to ghosts (`SearchBody.tsx` no-collapse rule).
    public var showsRecents: Bool {
        if effectiveQueryEmpty { return true }
        return !asksSignIn && !isShowingGhosts && results == nil && members.isEmpty && failedQuery == nil
    }

    /// True when `key` is a valid `@handle` lookup (starts with `@` followed by
    /// 3–30 lowercase alphanumeric characters with single interior hyphens, matching web `MemberHandleSchema`).
    public nonisolated static func isValidHandleQuery(_ key: String) -> Bool {
        guard key.hasPrefix("@") else { return false }
        let handle = String(key.dropFirst())
        guard handle.count >= 3, handle.count <= 30 else { return false }
        return handle.wholeMatch(of: /^[a-z0-9]+(-[a-z0-9]+)*$/) != nil
    }

    /// What Return opens: the first result as drawn (the web's Enter opens
    /// the first cell), a member, a series or a person.
    public enum Top: Sendable, Equatable {
        case member(SearchMe.MemberResult)
        case series(SearchResults.SeriesResult)
        case person(SearchResults.PersonResult)
    }

    /// The first result as the overlay draws them (members, then the block
    /// `first` names, then the other), only when the current `results`
    /// match the live query.
    public var topResult: Top? {
        let key = Self.normalizedKey(query)
        guard !key.isEmpty, let results, results.query == key else { return nil }
        return Self.top(of: results, members: members)
    }

    private static func top(of results: SearchResults, members: [SearchMe.MemberResult]) -> Top? {
        if let member = members.first { return .member(member) }
        let series = results.series.first.map(Top.series)
        let person = results.people.first.map(Top.person)
        return results.first == .people ? person ?? series : series ?? person
    }

    /// A Return that came before its answer: the answer's top opens.
    private func openAhead(_ key: String) {
        guard enterAheadKey == key, let results else { return }
        enterAheadKey = nil
        if let top = Self.top(of: results, members: members) {
            onEnterAheadMatch?(top)
        }
    }

    /// The answer as shown: an empty one says "Nothing for …" with the
    /// query as typed (the web's `nothingFor`), not the server's key.
    private static func shown(_ answer: SearchResults, typed: String) -> SearchResults {
        guard answer.series.isEmpty, answer.people.isEmpty, answer.status?.isEmpty == false else { return answer }
        var shown = answer
        shown.status = "Nothing for “\(typed)”"
        return shown
    }

    public func syncAuthScope(signedIn: Bool) {
        guard signedIn != signedInScope else { return }
        signedInScope = signedIn
        recent = Self.loadRecent(signedIn: signedIn, from: defaults)
        if !signedIn {
            members = []
            memberCache.removeAll()
        }
    }

    public func updateQuery(_ raw: String, model: AppModel) {
        syncAuthScope(signedIn: model.phase == .signedIn)
        let clamped = raw.count > Self.maxQueryLength ? String(raw.prefix(Self.maxQueryLength)) : raw
        if clamped != query {
            query = clamped
        }
        let key = Self.normalizedKey(clamped)
        if enterAheadKey != nil && enterAheadKey != key {
            enterAheadKey = nil
        }
        guard !key.isEmpty, !asksSignIn else {
            resetResults()
            return
        }
        if key == lastSubmittedKey && failedQuery == nil {
            if searchTask != nil && scheduledKey != key {
                searchTask?.cancel()
                searchTask = nil
                inFlightKey = nil
                scheduledKey = key
                finishRequestTimers()
            }
            return
        }
        if key == scheduledKey && searchTask != nil {
            return
        }
        scheduleSearch(
            for: key,
            displayQuery: clamped.trimmingCharacters(in: .whitespacesAndNewlines),
            immediate: false,
            model: model
        )
    }

    /// Submits the current query immediately (e.g. Return key) and arms
    /// `enterAhead` so the top series result opens as soon as this query lands.
    public func submitImmediately(model: AppModel, openTopOnArrive: Bool = false) {
        syncAuthScope(signedIn: model.phase == .signedIn)
        let key = Self.normalizedKey(query)
        guard !key.isEmpty, !asksSignIn else { return }
        if openTopOnArrive {
            if let ready = topResult {
                onEnterAheadMatch?(ready)
                return
            }
            enterAheadKey = key
        }
        // Keep an already running network request for this exact key instead of restarting it on Return.
        if searchTask != nil, inFlightKey == key {
            return
        }
        scheduleSearch(
            for: key,
            displayQuery: query.trimmingCharacters(in: .whitespacesAndNewlines),
            immediate: true,
            model: model
        )
    }

    public func retry(model: AppModel) {
        syncAuthScope(signedIn: model.phase == .signedIn)
        let raw = failedQuery ?? query
        let key = Self.normalizedKey(raw)
        guard !key.isEmpty else { return }
        cache.remove(key)
        memberCache.remove(key)
        scheduleSearch(
            for: key,
            displayQuery: raw.trimmingCharacters(in: .whitespacesAndNewlines),
            immediate: true,
            model: model
        )
    }

    public func clear() {
        resetResults()
        query = ""
    }

    /// No search: every task stopped and every answer, ghost and failure gone.
    private func resetResults() {
        cancelAllTasks()
        enterAheadKey = nil
        lastSubmittedKey = ""
        scheduledKey = ""
        inFlightKey = nil
        results = nil
        members = []
        isShowingGhosts = false
        isStale = false
        failedQuery = nil
    }

    public func recordRecent(id: Int, title: String, poster: String, year: String) {
        var next = recent.filter { $0.id != id }
        next.insert(SearchRecentSeries(id: id, title: title, poster: poster, year: year), at: 0)
        if next.count > Self.maxRecent {
            next = Array(next.prefix(Self.maxRecent))
        }
        recent = next
        Self.saveRecent(next, signedIn: signedInScope, to: defaults)
    }

    /// Awaits any in-flight debounced/network search task (useful in tests).
    public func settle() async {
        await searchTask?.value
    }

    // MARK: Private

    private func scheduleSearch(for key: String, displayQuery: String, immediate: Bool, model: AppModel) {
        searchTask?.cancel()
        searchTask = nil
        inFlightKey = nil
        scheduledKey = key

        let signedIn = model.phase == .signedIn
        let isHandleQuery = Self.isValidHandleQuery(key)

        // Instant hit from in-memory cache (backspacing / re-typing).
        if isHandleQuery, signedIn, let cachedMembers = memberCache.value(for: key) {
            cancelAllTasks()
            lastSubmittedKey = key
            members = cachedMembers
            let answer = SearchResults(
                first: .series,
                people: [],
                query: key,
                series: [],
                status: nil
            )
            results = answer
            isShowingGhosts = false
            isStale = false
            failedQuery = nil
            onSearchResults?(answer)
            openAhead(key)
            return
        }
        if !isHandleQuery, let cached = cache.value(for: key) {
            cancelAllTasks()
            lastSubmittedKey = key
            results = Self.shown(cached, typed: displayQuery)
            members = []
            isShowingGhosts = false
            isStale = false
            failedQuery = nil
            onSearchResults?(cached)
            openAhead(key)
            return
        }

        // Include empty status & failed results so typing/retrying dims stale content after staleDelay.
        let hasExisting = results != nil || !members.isEmpty || failedQuery != nil

        searchTask = Task { [weak self] in
            if !immediate, let self, self.debounce > .zero {
                try? await Task.sleep(for: self.debounce)
                guard !Task.isCancelled, self.scheduledKey == key else { return }
            }
            guard let self, self.scheduledKey == key else { return }
            self.lastSubmittedKey = key
            self.inFlightKey = key

            // Start stall/ghost timers once per pending period (never reset staleTask per keystroke).
            if hasExisting {
                if self.staleTask == nil && !self.isStale {
                    self.staleTask = Task { [weak self] in
                        guard let self else { return }
                        try? await Task.sleep(for: self.staleDelay)
                        guard !Task.isCancelled else { return }
                        self.isStale = true
                    }
                }
            } else if self.ghostTask == nil && !self.isShowingGhosts {
                self.ghostTask = Task { [weak self] in
                    guard let self else { return }
                    try? await Task.sleep(for: self.ghostDelay)
                    guard !Task.isCancelled else { return }
                    if self.results == nil && self.members.isEmpty && self.failedQuery == nil {
                        self.isShowingGhosts = true
                    }
                }
            }

            do {
                if isHandleQuery && signedIn {
                    let meAnswer = try await model.searchMe(key)
                    guard !Task.isCancelled, self.scheduledKey == key else { return }
                    self.inFlightKey = nil
                    self.finishRequestTimers()
                    self.members = meAnswer.members
                    // Nobody has this handle yet: they may the next time it
                    // is typed, so only a member found is kept.
                    if !meAnswer.members.isEmpty {
                        self.memberCache.set(meAnswer.members, for: key)
                    }
                    let answer = SearchResults(
                        first: .series,
                        people: [],
                        query: key,
                        series: [],
                        status: meAnswer.members.isEmpty ? "Nothing for “\(displayQuery)”" : nil
                    )
                    self.results = answer
                    self.failedQuery = nil
                    self.onSearchResults?(answer)
                    self.openAhead(key)
                    return
                }

                // Regular series/people queries hit ONLY `/api/app/search`; watched
                // badges come live from `model.homeViewer.watchedIds`.
                let answer = try await model.search(key)
                guard !Task.isCancelled, self.scheduledKey == key else { return }

                self.inFlightKey = nil
                self.finishRequestTimers()
                self.cache.set(answer, for: key)
                self.results = Self.shown(answer, typed: displayQuery)
                self.members = []
                self.failedQuery = nil
                self.onSearchResults?(answer)
                self.openAhead(key)
            } catch {
                guard !Task.isCancelled, self.scheduledKey == key else { return }
                self.inFlightKey = nil
                self.finishRequestTimers()
                self.enterAheadKey = nil
                // Clear stale results so they never linger underneath the error banner.
                self.results = nil
                self.members = []
                self.failedQuery = displayQuery
                self.onSearchFailed?(displayQuery)
            }
        }
    }

    private func finishRequestTimers() {
        ghostTask?.cancel()
        ghostTask = nil
        staleTask?.cancel()
        staleTask = nil
        isShowingGhosts = false
        isStale = false
    }

    private func cancelAllTasks() {
        searchTask?.cancel()
        searchTask = nil
        ghostTask?.cancel()
        ghostTask = nil
        staleTask?.cancel()
        staleTask = nil
    }

    private static func loadRecent(signedIn: Bool, from defaults: UserDefaults) -> [SearchRecentSeries] {
        let key = signedIn ? signedInRecentKey : signedOutRecentKey
        guard let data = defaults.data(forKey: key),
              let decoded = try? JSONDecoder().decode([SearchRecentSeries].self, from: data) else {
            return []
        }
        return Array(decoded.prefix(maxRecent))
    }

    private static func saveRecent(_ items: [SearchRecentSeries], signedIn: Bool, to defaults: UserDefaults) {
        let key = signedIn ? signedInRecentKey : signedOutRecentKey
        guard let data = try? JSONEncoder().encode(items) else { return }
        defaults.set(data, forKey: key)
    }
}
