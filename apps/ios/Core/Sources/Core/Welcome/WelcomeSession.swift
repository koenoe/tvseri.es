import Foundation
import Observation

/// One run of the welcome: its words, where it stands, the grids' pages and
/// what the member picked on the way. The views draw it and send the marks
/// through the series store; the session reads the tiles' states again
/// after each (`refreshStates`), so every tile shows the server's words.
@MainActor
@Observable
public final class WelcomeSession {
    /// One list's tiles, page after page (Show more adds the next twelve).
    public struct Grid: Equatable, Sendable {
        public var tiles: [WelcomeTile] = []
        public var nextPage: Int?
        public var loading = false
        public var failed = false

        public init(tiles: [WelcomeTile] = [], nextPage: Int? = nil) {
            self.tiles = tiles
            self.nextPage = nextPage
        }
    }

    /// A search's state for the grid it filters.
    public enum Search: Equatable, Sendable {
        case idle
        case searching(String)
        case results(String, [WelcomeTile])
        case offline(String)
        case failed(String)
    }

    public private(set) var welcome: Welcome?
    public private(set) var failed = false
    public var flow: WelcomeFlow
    /// Today's top series: the region's, then the member's services' once
    /// they pick some.
    public private(set) var top: WelcomeTop?
    public private(set) var grids: [WelcomeList: Grid] = [:]
    public private(set) var search: [SetupPart: Search] = [:]
    /// Watched's list before the answer names its first tab.
    public static let firstWatchedList: WelcomeList = .topRated
    /// The watched step's tab.
    public var watchedList: WelcomeList = WelcomeSession.firstWatchedList
    /// Every series answered on the way, in the order answered, and the
    /// step it was answered in: the steps' counts and profile preview
    /// follow each one's state from the server.
    public private(set) var answered: [Int] = []
    private(set) var answeredIn: [Int: SetupPart] = [:]
    /// The series last tapped: the ground's art follows it.
    public var lastTapped: Int?
    /// What the grids are asked for: the member's region and services.
    public private(set) var catalogue: WelcomeCatalogue?

    private var tilesByID: [Int: WelcomeTile] = [:]
    @ObservationIgnored private var pending: [Int: Selection] = [:]
    @ObservationIgnored private var writes: [Int: Task<SeriesStore.PressResult, Never>] = [:]
    @ObservationIgnored private var undoSnapshots: [Int: (SeriesStore.PressResult, Selection)] = [:]
    @ObservationIgnored private var answerRevisions: [Int: Int] = [:]
    @ObservationIgnored private var servicesGeneration = 0
    @ObservationIgnored private let start: SetupPart?

    public init(at part: SetupPart? = nil) {
        start = part
        flow = WelcomeFlow(steps: [], at: part)
    }

    /// A session on a known answer (previews, tests, demo).
    public init(welcome: Welcome, at part: SetupPart? = nil) {
        start = part
        flow = WelcomeFlow(steps: welcome.steps, at: part)
        self.welcome = welcome
        top = welcome.top
    }

    // MARK: Reading

    /// Paints any cached welcome words and grids already in memory so opening
    /// from Finish setting up lands directly on the target step on frame 0
    /// without flashing a loading spinner.
    public func paint(model: AppModel) {
        if welcome == nil, let cached = model.cached(.welcome) {
            applyWelcome(cached)
        }
        // Services unknown: what a prewarm whose services read failed asked for.
        let catalogue = currentCatalogue(model: model)
            ?? Self.catalogue(words: welcome, chosen: nil, kept: nil, stored: nil)
        guard let catalogue else { return }
        for list in [WelcomeList.watching, watchedList, .topRated, .onYourServices] {
            if grids[list]?.tiles.isEmpty != false,
               let cached = model.cached(.welcomeSuggestions(list, page: 1, catalogue: catalogue)) {
                receive(cached, list: list, page: 1)
            }
        }
    }

    /// What the grids are asked for (`WelcomeCatalogue`): the region the
    /// member picked on the services step, else the welcome's; the services
    /// they picked there, else the ones the server last kept, else the
    /// Streaming services page's.
    static func catalogue(
        words: Welcome?,
        chosen: SettingsServices?,
        kept: [StreamingService]?,
        stored: SettingsServices?
    ) -> WelcomeCatalogue? {
        guard let region = chosen?.region.code ?? words?.region.code ?? stored?.region.code else { return nil }
        let services = chosen?.selected ?? kept ?? stored?.selected ?? []
        return WelcomeCatalogue(region: region, services: services.map(\.id))
    }

    /// The catalogue from what's in memory, kept for the session's grids
    /// once both the region and the member's services are known.
    private func currentCatalogue(model: AppModel) -> WelcomeCatalogue? {
        if let catalogue { return catalogue }
        let kept = model.profileStore.liveWatchesOn?.services
        let stored = model.cached(.settingsServices())
        guard kept != nil || stored != nil else { return nil }
        catalogue = Self.catalogue(words: welcome ?? model.cached(.welcome), chosen: nil, kept: kept, stored: stored)
        return catalogue
    }

    /// The catalogue, reading the welcome's words and the member's services
    /// first when nothing in memory names the region.
    private func loadCatalogue(model: AppModel) async -> WelcomeCatalogue? {
        if let known = currentCatalogue(model: model) { return known }
        async let words = try? model.load(.welcome)
        async let page = try? model.load(.settingsServices())
        let (loadedWords, loadedPage) = await (words, page)
        if catalogue == nil {
            catalogue = Self.catalogue(
                words: welcome ?? loadedWords,
                chosen: nil,
                kept: model.profileStore.liveWatchesOn?.services,
                stored: loadedPage
            )
        }
        return catalogue
    }

    /// Prewarms the welcome words, services and first suggestion pages while
    /// Finish setting up is visible on Home or Profile so tapping Continue
    /// opens straight into its step with zero loading state. Once per
    /// signed-in session and account (`WelcomePrewarms`): the welcome reads
    /// its own answers again as it opens. A prewarm called off (the card left)
    /// or whose words didn't load warms again on the next appearance.
    public static func prewarm(model: AppModel, target: SetupPart? = nil) async {
        guard model.phase == .signedIn else { return }
        let session = model.services.screens.session
        let account = model.me?.id
        let needed = model.welcomePrewarms.needed(for: target, session: session, account: account)
        guard !needed.isEmpty else { return }
        var warmed: Set<WelcomePrewarms.Part> = []
        async let loadedWords: Welcome? = try? model.load(.welcome)
        async let loadedPage: SettingsServices? = try? model.load(.settingsServices())
        let (words, page) = await (loadedWords, loadedPage)
        // The suggestions are asked for the catalogue the welcome will ask
        // for, so its first frame finds them in memory.
        guard let words, let catalogue = Self.catalogue(
            words: words,
            chosen: nil,
            kept: model.profileStore.liveWatchesOn?.services,
            stored: page
        ) else { return }
        if needed.contains(.base),
           (try? await model.load(.welcomeSuggestions(.watching, page: 1, catalogue: catalogue))) != nil {
            warmed.insert(.base)
        }
        if needed.contains(.watched) {
            let watchedList = words.watched.tabs.first?.list ?? .topRated
            if (try? await model.load(.welcomeSuggestions(watchedList, page: 1, catalogue: catalogue))) != nil {
                warmed.insert(.watched)
            }
        }
        guard !Task.isCancelled else { return }
        model.welcomePrewarms.warmed(warmed, session: session, account: account)
    }

    /// The words and the watching step's first page, side by side.
    /// The grid waits for the region only when nothing kept names it.
    /// Called off (its view went before the answer), it hasn't failed.
    public func load(model: AppModel) async {
        failed = false
        if welcome == nil, let kept = await model.restore(.welcome) {
            applyWelcome(kept)
        }
        if catalogue == nil, model.cached(.settingsServices()) == nil {
            _ = await model.restore(.settingsServices())
        }
        async let words = try? model.load(.welcome)
        async let first: Void = loadPage(.watching, model: model)
        guard let answer = await words else {
            _ = await first
            if welcome == nil, !Task.isCancelled { failed = true }
            return
        }
        applyWelcome(answer)
        _ = await first
    }

    private func applyWelcome(_ answer: Welcome) {
        if welcome == nil {
            let done = Set(answer.setup?.bars.filter(\.done).map(\.part) ?? [])
            flow = WelcomeFlow(steps: answer.steps, at: start, completed: done)
        }
        welcome = answer
        if top == nil { top = answer.top }
        if let list = answer.watched.tabs.first?.list, grids[watchedList] == nil {
            watchedList = list
        }
    }

    /// The list's tiles; loading while it has no answer yet, so a list on
    /// show is never blank.
    public func grid(_ list: WelcomeList) -> Grid {
        if let grid = grids[list] { return grid }
        var unread = Grid()
        unread.loading = true
        return unread
    }

    /// The list's first page if it has none yet, or its next (Show more).
    public func loadPage(_ list: WelcomeList, model: AppModel) async {
        var grid = grids[list] ?? Grid()
        guard !grid.loading else { return }
        let page = grid.tiles.isEmpty ? 1 : grid.nextPage
        guard let page else { return }
        let epoch = servicesGeneration
        grid.loading = true
        grid.failed = false
        grids[list] = grid
        do throws(LoadError) {
            guard let catalogue = await loadCatalogue(model: model) else {
                throw LoadError.api(Task.isCancelled ? .transport(.cancelled) : .notFound)
            }
            let answer = try await model.load(.welcomeSuggestions(list, page: page, catalogue: catalogue))
            guard epoch == servicesGeneration else { return }
            receive(answer, list: list, page: page)
            await loadStates(answer.items.map(\.seriesId), model: model)
        } catch {
            guard epoch == servicesGeneration else { return }
            grids[list]?.loading = false
            grids[list]?.failed = !error.isCancellation
        }
    }

    /// Takes one page: later pages follow the ones before, a tile already
    /// shown keeps its place and any in-session answer stands over cached data.
    public func receive(_ answer: WelcomeSuggestions, list: WelcomeList, page: Int) {
        let merged = mergeInSessionStates(answer.items)
        var grid = grids[list] ?? Grid()
        let base = page == 1 ? [] : grid.tiles
        let known = Set(base.map(\.seriesId))
        grid.tiles = base + merged.filter { !known.contains($0.seriesId) }
        grid.nextPage = answer.nextPage
        grid.loading = false
        grid.failed = false
        grids[list] = grid
        if page == 1, let top = answer.top { self.top = top }
        remember(merged)
    }

    /// Searches every series for `part`'s grid; an empty query shows the
    /// grid again.
    public func search(_ query: String, for part: SetupPart, model: AppModel) async {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else {
            search[part] = .idle
            return
        }
        search[part] = .searching(q)
        do throws(LoadError) {
            let answer = try await model.load(.welcomeSearch(q))
            guard search[part] == .searching(q) else { return }
            let merged = mergeInSessionStates(answer.items)
            remember(merged)
            search[part] = .results(q, merged)
            await loadStates(answer.items.map(\.seriesId), model: model)
        } catch {
            guard search[part] == .searching(q), !error.isCancellation else { return }
            search[part] = error.isOffline ? .offline(q) : .failed(q)
        }
    }

    public func searchState(_ part: SetupPart) -> Search {
        search[part] ?? .idle
    }

    /// The member picked services or a region (`page`, the Streaming
    /// services page as the save left it): the grids are asked for the new
    /// catalogue, Watching's at once, the others as they show; Today's top
    /// and the watched step's tabs (On your services once one is picked)
    /// follow the words.
    public func servicesChanged(_ page: SettingsServices?, model: AppModel) async {
        servicesGeneration &+= 1
        let epoch = servicesGeneration
        let next = Self.catalogue(
            words: welcome,
            chosen: page,
            kept: model.profileStore.liveWatchesOn?.services,
            stored: model.cached(.settingsServices())
        )
        if next != catalogue {
            catalogue = next
            // Asked for the old catalogue: each reads again as it shows.
            grids = grids.filter { $0.key == .watching }
        }
        async let words = try? model.load(.welcome, joining: false)
        var answer: WelcomeSuggestions?
        if let next {
            answer = try? await model.load(.welcomeSuggestions(.watching, catalogue: next), joining: false)
        }
        if let answer {
            if epoch == servicesGeneration {
                receive(answer, list: .watching, page: 1)
                await loadStates(answer.items.map(\.seriesId), model: model)
            }
        } else if epoch == servicesGeneration {
            var grid = grids[.watching] ?? Grid()
            grid.loading = false
            if grid.tiles.isEmpty {
                grid.failed = true
            }
            grids[.watching] = grid
        }
        if let answer = await words, epoch == servicesGeneration {
            welcome = answer
            if !answer.watched.tabs.contains(where: { $0.list == watchedList }),
               let fallback = answer.watched.tabs.first?.list {
                watchedList = fallback
            }
        }
        // On show, nothing else asks for it: the step reads as its tab changes.
        if epoch == servicesGeneration, flow.part == .watched, grids[watchedList] == nil {
            await loadPage(watchedList, model: model)
        }
    }

    // MARK: Picks

    public func state(_ id: Int) -> WelcomeState? {
        tilesByID[id]?.state
    }

    /// The step's button counts: the series it shows ticked
    /// (`WelcomeStanding`, the rule that draws the ✓), so every pick counts
    /// on one step only.
    public func count(_ part: SetupPart) -> Int {
        answered.count { standing($0, on: part) == .ticked }
    }

    /// How `id` shows on `part`'s grid: ticked, held for the other step, or
    /// unpicked. By its shelf alone, so where it was picked (and an Undo)
    /// never moves its count.
    public func standing(_ id: Int, on part: SetupPart) -> WelcomeStanding {
        WelcomeStanding(tilesByID[id]?.state, on: part)
    }

    /// Which words `id` shows on `part`'s grid; nil while it isn't picked.
    public func words(_ id: Int, on part: SetupPart) -> WelcomeTileWords? {
        WelcomeTileWords(tilesByID[id]?.state, on: part)
    }

    /// Every answered series that has a state, in the order answered: what
    /// the profile will show.
    public var pickedTiles: [WelcomeTile] {
        answered.compactMap { tilesByID[$0] }.filter { $0.state != nil }
    }

    /// The grid's tiles as `part` offers them: the watched step leaves out
    /// what was picked on Watching, so every suggested slot is one to answer
    /// (the web's `WelcomeGrid`); a season stop picked there stays. Watching
    /// keeps what moved to Watched in place, held, so a poster never
    /// vanishes under the finger after an answer.
    public func suggestions(_ tiles: [WelcomeTile], for part: SetupPart) -> [WelcomeTile] {
        Self.suggestions(tiles, for: part) { words($0, on: part) }
    }

    /// `suggestions(_:for:)` on its own rule.
    nonisolated public static func suggestions(
        _ tiles: [WelcomeTile],
        for part: SetupPart,
        words: (Int) -> WelcomeTileWords?
    ) -> [WelcomeTile] {
        guard part == .watched else { return tiles }
        return tiles.filter { words($0.seriesId) != .onWatching }
    }

    /// Reads the states of `ids` again after a mark, answered in `part`; a
    /// series answered again since `expectedRevisions` keeps its newer state.
    func refreshStates(
        _ ids: [Int],
        in part: SetupPart,
        model: AppModel,
        expectedRevisions: [Int: Int]
    ) async {
        guard !ids.isEmpty, let answer = try? await model.load(.welcomeStates(ids), joining: false) else { return }
        for entry in answer.states {
            if let expected = expectedRevisions[entry.seriesId], answerRevisions[entry.seriesId] != expected {
                continue
            }
            apply(entry.state, to: entry.seriesId, in: part)
        }
    }

    /// One tile's state, as the states read gives it, answered in `part`.
    /// A series taken back (no state) leaves the picks.
    public func apply(_ state: WelcomeState?, to id: Int, in part: SetupPart) {
        update(id) { $0.state = state }
        if state == nil {
            answered.removeAll { $0 == id }
            answeredIn[id] = nil
        } else {
            if !answered.contains(id) {
                answered.append(id)
            }
            answeredIn[id] = part
        }
    }

    /// The viewer's states for tiles a public page brought (its tiles carry
    /// none): a series answered in this session keeps its answer.
    private func loadStates(_ ids: [Int], model: AppModel) async {
        guard model.phase == .signedIn, !ids.isEmpty,
              let answer = try? await model.load(.welcomeStates(ids)) else { return }
        adopt(answer)
    }

    /// A states read for tiles a page brought: a state is an earlier run's
    /// (or the web's), so seen counts as watched and anything else as
    /// watching; an answer made in this session stands over it.
    func adopt(_ answer: WelcomeStates) {
        for entry in answer.states where answerRevisions[entry.seriesId] == nil {
            let id = entry.seriesId
            update(id) { $0.state = entry.state }
            if let state = entry.state {
                if !answered.contains(id) {
                    answered.append(id)
                    answeredIn[id] = state.kind.part
                }
            } else if answeredIn[id] != nil {
                answered.removeAll { $0 == id }
                answeredIn[id] = nil
            }
        }
    }

    // MARK: Private

    /// Preserves any in-session answer over stale cached/server suggestion
    /// states, and a state already read over a page's none (the public
    /// pages carry no states: `loadStates` reads them).
    private func mergeInSessionStates(_ tiles: [WelcomeTile]) -> [WelcomeTile] {
        tiles.map { tile in
            guard let existing = tilesByID[tile.seriesId],
                  answerRevisions[tile.seriesId] != nil || tile.state == nil
            else {
                return tile
            }
            var copy = tile
            copy.state = existing.state
            return copy
        }
    }

    private func remember(_ tiles: [WelcomeTile]) {
        for tile in tiles {
            let previous = tilesByID[tile.seriesId]
            tilesByID[tile.seriesId] = tile
            // A state a page brings is an earlier run's (or the web's):
            // seen counts as watched, anything else as watching.
            if previous == nil, let state = tile.state, !answered.contains(tile.seriesId) {
                answered.append(tile.seriesId)
                answeredIn[tile.seriesId] = state.kind.part
            }
        }
    }

    private func update(_ id: Int, _ change: (inout WelcomeTile) -> Void) {
        if var tile = tilesByID[id] {
            change(&tile)
            tilesByID[id] = tile
        }
        for list in grids.keys {
            guard var grid = grids[list],
                  let index = grid.tiles.firstIndex(where: { $0.seriesId == id })
            else { continue }
            change(&grid.tiles[index])
            grids[list] = grid
        }
        for (part, state) in search {
            guard case let .results(q, tiles) = state, let index = tiles.firstIndex(where: { $0.seriesId == id }) else { continue }
            var copy = tiles
            change(&copy[index])
            search[part] = .results(q, copy)
        }
    }
}

// MARK: Answers

extension WelcomeSession {
    /// The last saved position while a newer choice is on the screen.
    private struct Selection {
        let state: WelcomeState?
        let step: SetupPart?
    }

    private func selection(_ id: Int) -> Selection {
        Selection(state: state(id), step: answeredIn[id])
    }

    private func restore(_ selection: Selection, for id: Int) {
        apply(selection.state, to: id, in: selection.step ?? selection.state?.kind.part ?? .watching)
    }

    /// Draw every tap immediately. Only the latest tap may start a write.
    /// A write already sent must finish before we plan against its history.
    @discardableResult
    public func answer(_ answer: WelcomeAnswer, page: SeriesPage, in part: SetupPart, model: AppModel) async -> SeriesStore.PressResult? {
        let id = page.id
        lastTapped = id
        let revision = (answerRevisions[id] ?? 0) + 1
        answerRevisions[id] = revision
        undoSnapshots[id] = nil
        if pending[id] == nil { pending[id] = selection(id) }
        defer { if answerRevisions[id] == revision { pending[id] = nil } }

        let drawn = page.history?.resolved(answer) ?? answer
        apply(Self.provisional(drawn, words: welcome), to: id, in: part)
        _ = await writes[id]?.value
        guard answerRevisions[id] == revision, let before = pending[id] else { return nil }
        let history: SeriesHistory
        if let loaded = page.history {
            history = loaded
        } else {
            do throws(LoadError) {
                history = try await page.loadHistory()
            } catch {
                guard answerRevisions[id] == revision else { return nil }
                restore(before, for: id)
                if error.isCancellation { return nil }
                return SeriesStore.PressResult(outcome: error.endedSession ? .signedOut : .failed(savedSome: false))
            }
        }
        guard answerRevisions[id] == revision else { return nil }
        if history.resolved(answer) != drawn {
            apply(Self.provisional(history.resolved(answer), words: welcome), to: id, in: part)
        }
        let watchlisted = page.me?.lists.watchlist ?? (before.state?.kind == .watchlist)
        var response: SeriesStore.PressResult?
        if let plan = history.welcomePlan(answer, watchlisted: watchlisted) {
            let result = await write(id, to: selection(id)) { await page.press(plan) }
            guard answerRevisions[id] == revision else { return nil }
            switch result.outcome {
            case .saved, .savedUnread:
                if !result.undo.isEmpty { undoSnapshots[id] = (result, before) }
            case .refused, .failed, .signedOut:
                restore(before, for: id)
                guard result.outcome == .failed(savedSome: true) else { return result }
            }
            response = result
        }
        reconcile(id, in: part, revision: revision, model: model)
        return response
    }

    /// A multi-command press can save only part of its plan. Read back what
    /// stuck without delaying the toast, even when that toast reports failure.
    private func reconcile(_ id: Int, in part: SetupPart, revision: Int, model: AppModel) {
        Task { [weak self] in
            await self?.refreshStates([id], in: part, model: model, expectedRevisions: [id: revision])
        }
    }

    private func write(_ id: Int, to target: Selection, _ send: @escaping @MainActor () async -> SeriesStore.PressResult) async -> SeriesStore.PressResult {
        let write = Task {
            let result = await send()
            switch result.outcome {
            case .saved, .savedUnread: pending[id] = target
            case .refused, .failed, .signedOut: break
            }
            writes[id] = nil
            return result
        }
        writes[id] = write
        return await write.value
    }

    /// An old toast must never undo a newer choice.
    @discardableResult
    public func undo(_ result: SeriesStore.PressResult, page: SeriesPage, in part: SetupPart, model: AppModel) async -> SeriesStore.PressResult? {
        let id = page.id
        guard let (saved, target) = undoSnapshots[id], saved == result else { return nil }
        undoSnapshots[id] = nil
        let revision = (answerRevisions[id] ?? 0) + 1
        answerRevisions[id] = revision
        pending[id] = selection(id)
        restore(target, for: id)
        let undone = await write(id, to: target) { await page.undo(result.undo) }
        guard answerRevisions[id] == revision, let confirmed = pending.removeValue(forKey: id) else { return nil }
        restore(confirmed, for: id)
        if undone.saved || undone.outcome == .failed(savedSome: true) {
            reconcile(id, in: confirmed.step ?? part, revision: revision, model: model)
        }
        return undone
    }

    /// The optimistic state an answer stands for while it saves, covering
    /// every answer kind so taps never wait on the network. Worded as the
    /// server words the state the marks leave (the web's `welcomeStateOf`),
    /// so the label doesn't change when the states read lands: up to S01E01
    /// is "Just started".
    static func provisional(_ answer: WelcomeAnswer, words: Welcome?) -> WelcomeState? {
        let answers = words?.watching.answers
        let states = words?.states
        return switch answer {
        case .started, .upTo(Episode.Ref(seasonNumber: 1, episodeNumber: 1)):
            WelcomeState(kind: .watching, label: answers?.started ?? "")
        case .seenAll:
            WelcomeState(kind: .finished, label: answers?.seenAll ?? "")
        case .watchlist:
            WelcomeState(kind: .watchlist, label: answers?.watchlist ?? "")
        case .remove:
            nil
        case let .upTo(ref):
            WelcomeState(kind: .watching, label: Welcome.fill(states?.upTo ?? "", ["code": ref.code]))
        case let .season(season):
            WelcomeState(kind: .stopped, label: words?.stoppedAfter(season: season) ?? "")
        case let .stoppedAt(ref):
            WelcomeState(kind: .stopped, label: Welcome.fill(words?.watched.stoppedAfter ?? "", ["label": ref.code]))
        }
    }
}
