import Foundation
import Observation

/// One series in the store: the server's base (as last read or answered)
/// and the writes still pending, in order. Every screen draws the view:
/// the base with the pending writes on top (the web's `applyPending`), so a
/// mark shows at once and the same everywhere. An answer replaces the base
/// for what it touched and drops its write; a failure drops only its own
/// write, the later ones staying drawn on top. Its own `@Observable`, so a
/// write re-renders only the views of this series.
@MainActor
@Observable
public final class SeriesEntry {
    public let id: Int

    // MARK: The view

    public private(set) var me: SeriesMe?
    public private(set) var seasons: [Int: Season] = [:]
    public private(set) var history: SeriesHistory?
    /// Its shelves with the pending writes drawn; nil when nothing here
    /// knows them (the lanes' own answers stand).
    public private(set) var library: LibraryPatch?
    /// The server's last Up next for it (`placement`); unknown until a write answers.
    public private(set) var upNext: PlacedUpNext = .unknown
    /// The writes not answered yet, in order: Home's Continue card draws them.
    public private(set) var pendingCommands: [SeriesMarkCommand] = []
    /// Episodes a press is writing now: a second press on any of them waits its turn.
    public private(set) var savingRefs: Set<Episode.Ref> = []
    /// A whole-series or whole-season press is writing.
    public private(set) var busyScope = false
    /// The store's clock when the server last placed it (a write's answer).
    public private(set) var placedAt: UInt64 = 0

    public enum PlacedUpNext: Sendable, Equatable {
        case unknown
        /// Nothing aired left, or set aside: out of Continue watching.
        case none
        /// With its card's facts line as the server words it (nil: keep the
        /// card's own), and the service that brought its last watch.
        case item(UpNext, facts: [UpNextFact]?, service: String?)
    }

    // MARK: Base and pending

    struct Base {
        var me: SeriesMe?
        var seasons: [Int: Season] = [:]
        var history: SeriesHistory?
        /// Its shelves as the server last placed it (or a bulk write saved them).
        var library: LibraryPatch?
        var upNext: PlacedUpNext = .unknown
    }

    struct Pending {
        let id: UUID
        let press: UUID
        let input: SeriesMarkInput
        let newWatchedCount: Int?
    }

    @ObservationIgnored var base = Base()
    @ObservationIgnored private(set) var pending: [Pending] = []
    /// The last write sent: the next one waits for it (the web's `createChains`).
    @ObservationIgnored private var tail: Task<Void, Never>?
    /// Bumped by every write drawn or settled: a read that started before
    /// one never replaces the base.
    @ObservationIgnored private(set) var epoch: UInt64 = 0
    /// Presses whose earlier write failed: their later writes are never sent.
    @ObservationIgnored private var abandoned: Set<UUID> = []
    /// Reads an answer left owed, made once the writes go quiet.
    @ObservationIgnored private var owedSeasons: Set<Int> = []
    @ObservationIgnored private var owesHistory = false
    @ObservationIgnored private var owesMe = false
    /// The device's region the series is read in (its rating and provider).
    @ObservationIgnored public var region: String = Locale.appRegion

    init(id: Int) {
        self.id = id
    }

    // MARK: Reads

    /// What a read hands back to `receive`: the base it may replace.
    public struct ReadStamp: Sendable, Equatable {
        let epoch: UInt64
    }

    /// Taken when a read starts.
    public var readStamp: ReadStamp { ReadStamp(epoch: epoch) }

    /// A read the store may take: none started before a write landed or
    /// while one was pending, since it may or may not hold it.
    func accepts(_ stamp: ReadStamp?) -> Bool {
        guard let stamp else { return true }
        return stamp.epoch == epoch && pending.isEmpty
    }

    /// Takes a read, or refuses it (false). A refused read of something
    /// the store doesn't hold, or that it owed (`owed`), is owed: read again
    /// once the writes go quiet.
    @discardableResult
    func receive(me: SeriesMe, stamp: ReadStamp?, owed: Bool = false) -> Bool {
        guard accepts(stamp) else {
            if owed || base.me == nil { owesMe = true; payOwedReads() }
            return false
        }
        base.me = me
        redraw()
        return true
    }

    @discardableResult
    func receive(season: Season, as number: Int, stamp: ReadStamp?, owed: Bool = false) -> Bool {
        guard accepts(stamp) else {
            if owed || base.seasons[number] == nil { owedSeasons.insert(number); payOwedReads() }
            return false
        }
        base.seasons[number] = season
        redraw()
        return true
    }

    @discardableResult
    func receive(history: SeriesHistory, stamp: ReadStamp?, owed: Bool = false) -> Bool {
        guard accepts(stamp) else {
            if owed || base.history == nil { owesHistory = true; payOwedReads() }
            return false
        }
        base.history = history
        redraw()
        return true
    }

    /// Paints what the device kept, before any read answers.
    func seed(me: SeriesMe?, season: (Int, Season)?, history: SeriesHistory?) {
        var changed = false
        if base.me == nil, let me { base.me = me; changed = true }
        if let (number, season) = season, base.seasons[number] == nil { base.seasons[number] = season; changed = true }
        if base.history == nil, let history { base.history = history; changed = true }
        if changed { redraw() }
    }

    /// An episode read on its own (the episode sheet) as the store draws
    /// it: the mark and record of its tile when its season is held, else
    /// with the pending writes drawn on it.
    /// `since`: when the episode was read; with no write since, it is
    /// drawn as read.
    public func drawn(_ episode: Episode, since: ReadStamp?) -> Episode {
        guard let since, since.epoch != epoch else { return episode }
        var drawn = episode
        if let tile = seasons[episode.seasonNumber]?.episode(numbered: episode.episodeNumber) {
            // The tile words some records apart from the sheet ("Not watched
            // yet"): it wins only where a write changed the mark or the date.
            let redated = tile.mark.isWatched && episode.mark.isWatched && tile.record?.at != episode.record?.at
            guard tile.mark != episode.mark || redated else { return episode }
            drawn.mark = tile.mark
            drawn.record = tile.record
            drawn.sub = nil
            return drawn
        }
        for command in pendingCommands {
            SeriesMutations.apply(command, to: &drawn)
        }
        return drawn
    }

    /// An episode's mark as drawn here: its tile's when its season is held,
    /// else what the pending writes make it; nil when nothing here knows
    /// (a lane's own answer stands).
    public func mark(of ref: Episode.Ref) -> EpisodeMark? {
        if let tile = seasons[ref.seasonNumber]?.episode(numbered: ref.episodeNumber) {
            return tile.mark
        }
        var mark: EpisodeMark?
        for command in pendingCommands {
            switch command {
            case let .markEpisodes(items) where items.contains { $0.ref == ref }:
                mark = .watched
            case let .unmarkEpisodes(refs) where refs.contains(ref):
                mark = .open
            case let .markScope(season, _) where (season ?? ref.seasonNumber) == ref.seasonNumber && ref.seasonNumber > 0:
                if mark != .skipped { mark = .watched }
            case let .unmarkScope(season) where (season ?? ref.seasonNumber) == ref.seasonNumber && ref.seasonNumber > 0:
                if mark != .skipped { mark = .open }
            case .markNext where me?.remote.next.episode == ref:
                mark = .watched
            case let .stopAt(target) where ref.seasonNumber > 0:
                if ref <= target {
                    if mark != .skipped { mark = .watched }
                } else if mark?.isWatched == true {
                    mark = .open
                }
            case let .prefs(patch):
                if patch.skip?.contains(ref.code) == true { mark = .skipped }
                if patch.unskip?.contains(ref.code) == true { mark = .open }
            default:
                break
            }
        }
        return mark
    }

    /// Whether the store holds the episode's season, so `drawn` follows it after an answer.
    public func holdsSeason(of ref: Episode.Ref) -> Bool {
        seasons[ref.seasonNumber]?.episode(numbered: ref.episodeNumber) != nil
    }

    // MARK: Writes

    /// True while another press writes any of `plan`'s episodes, or, for a
    /// whole-series or season press, while another one runs.
    public func isSaving(_ plan: MarkPlan) -> Bool {
        !savingRefs.isDisjoint(with: plan.refs) || (plan.isScope && busyScope)
    }

    func beginSaving(_ plan: MarkPlan) {
        savingRefs.formUnion(plan.refs)
        if plan.isScope { busyScope = true }
    }

    func endSaving(_ plan: MarkPlan) {
        savingRefs.subtract(plan.refs)
        if plan.isScope { busyScope = false }
    }

    /// Whether a list write for `list` is pending, and the value it sends.
    public func pendingValue(_ list: SeriesMarkCommand.ListKind) -> Bool? {
        pendingCommands.reversed().lazy.compactMap { command -> Bool? in
            if case let .setInList(kind, value) = command, kind == list { return value }
            return nil
        }.first
    }

    /// How a queued write ended.
    enum Settled {
        case answered(SeriesMarkResult)
        case failed(LoadError)
        case savedUnread
        /// An earlier write of its press failed: never sent.
        case abandoned
    }

    /// Draws `input` at once and queues it behind the series' other writes.
    func enqueue(
        _ input: SeriesMarkInput,
        press: UUID,
        clock: @escaping @MainActor () -> UInt64,
        backend: any SeriesStoreBackend
    ) -> Task<Settled, Never> {
        let write = Pending(id: UUID(), press: press, input: input, newWatchedCount: newlyWatched(input.command))
        pending.append(write)
        epoch &+= 1
        redraw()
        let previous = tail
        let region = region
        let sent = Task { @MainActor [weak self, backend] () -> Settled in
            await previous?.value
            guard let self, self.pending.contains(where: { $0.id == write.id }) else { return .abandoned }
            guard !self.abandoned.contains(press) else {
                self.drop(write.id)
                return .abandoned
            }
            do throws(SeriesWriteError) {
                let answer = try await backend.send(input, series: self.id, region: region)
                self.settle(write, answer: answer, at: clock())
                return .answered(answer)
            } catch {
                switch error {
                case .savedUnread:
                    self.settleUnread(write)
                    return .savedUnread
                case let .failed(failure):
                    // Its press's later writes go with it, never sent.
                    self.abandoned.insert(press)
                    self.dropPress(press)
                    return .failed(failure)
                }
            }
        }
        tail = Task { _ = await sent.value }
        return sent
    }

    /// The press is over: its abandoned writes are forgotten.
    func finish(press: UUID) {
        abandoned.remove(press)
    }

    private func settle(_ write: Pending, answer: SeriesMarkResult, at clock: UInt64) {
        guard let index = pending.firstIndex(where: { $0.id == write.id }) else { return }
        pending.remove(at: index)
        epoch &+= 1
        let command = write.input.command
        // Before the answer: where Next up was when the write was made.
        let next = base.me?.remote.next.episode
        let touched = touchedSeasons(command)
        base.me = answer.series
        var answered = Set<Int>()
        for season in answer.seasons {
            base.seasons[season.number] = season
            answered.insert(season.number)
        }
        // A season the write touched that the answer left out: drawn as
        // the write left it, then read again.
        for number in touched where !answered.contains(number) {
            guard var season = base.seasons[number] else { continue }
            SeriesMutations.apply(command, to: &season)
            base.seasons[number] = season
            owedSeasons.insert(number)
        }
        if var history = base.history {
            SeriesMutations.apply(command, to: &history, nextEpisode: next)
            base.history = history
            // The server picks these dates (air days) and episodes (Next up).
            if command.isGuessedLocally { owesHistory = true }
        }
        if let placement = answer.placement {
            let series = placement.series
            base.library = LibraryPatch(series.library)
            base.upNext = if let item = series.upNext {
                .item(item, facts: placement.upNextFacts, service: placement.lastWatchedService)
            } else if series.factsKnown { .none } else { .unknown }
            placedAt = clock
        }
        redraw()
        payOwedReads()
    }

    /// Saved, but not read back: kept as drawn, then read again. Never
    /// taken back, as nothing failed.
    private func settleUnread(_ write: Pending) {
        guard let index = pending.firstIndex(where: { $0.id == write.id }) else { return }
        pending.remove(at: index)
        epoch &+= 1
        let command = write.input.command
        let next = base.me?.remote.next.episode
        let prior = base.me
        if var me = base.me {
            SeriesMutations.apply(command, to: &me, newWatchedCount: write.newWatchedCount)
            base.me = me
        }
        for (number, var season) in base.seasons {
            SeriesMutations.apply(command, to: &season, nextEpisode: next, ownsNextUp: Self.ownsNextUp(number, prior))
            base.seasons[number] = season
        }
        if var history = base.history {
            SeriesMutations.apply(command, to: &history, nextEpisode: next)
            base.history = history
            owesHistory = true
        }
        base.library = (base.library ?? LibraryPatch()).applying(command, me: base.me)
        owesMe = true
        owedSeasons.formUnion(touchedSeasons(command).intersection(base.seasons.keys))
        redraw()
        payOwedReads()
    }

    private func dropPress(_ press: UUID) {
        pending.removeAll { $0.press == press }
        epoch &+= 1
        redraw()
        payOwedReads()
    }

    private func drop(_ id: UUID) {
        guard let index = pending.firstIndex(where: { $0.id == id }) else { return }
        pending.remove(at: index)
        epoch &+= 1
        redraw()
        payOwedReads()
    }

    @ObservationIgnored weak var backend: (any SeriesStoreBackend)?
    /// Its card in Home's Continue watching, as Home last answered it.
    @ObservationIgnored var continueCard: HomeMe.ContinueItem?
    /// Told whenever the series or its shelves as drawn change.
    @ObservationIgnored var onChange: (() -> Void)?

    /// The reads an answer left owed, once no write is pending (one would
    /// make them stale). One that fails stays owed until the next write
    /// settles, never tried in a loop on a dead connection.
    private func payOwedReads() {
        guard pending.isEmpty, let backend else { return }
        let seasons = owedSeasons
        let history = owesHistory
        let me = owesMe
        guard !seasons.isEmpty || history || me else { return }
        owedSeasons = []
        owesHistory = false
        owesMe = false
        let stamp = readStamp
        let region = region
        let id = id
        Task { @MainActor [weak self] in
            if me {
                if let fresh = await backend.reloadMe(series: id, region: region) {
                    self?.receive(me: fresh, stamp: stamp, owed: true)
                } else {
                    self?.owesMe = true
                }
            }
            for number in seasons.sorted() {
                if let fresh = await backend.reloadSeason(number, series: id) {
                    self?.receive(season: fresh, as: number, stamp: stamp, owed: true)
                } else {
                    self?.owedSeasons.insert(number)
                }
            }
            if history {
                if let fresh = await backend.reloadHistory(series: id) {
                    self?.receive(history: fresh, stamp: stamp, owed: true)
                } else {
                    self?.owesHistory = true
                }
            }
        }
    }

    // MARK: The view

    /// The base with every pending write drawn on it, in order. A value is
    /// set only when it changes, so a write notifies only what it changed.
    private func redraw() {
        let shownContinueCard = continueCard
        var me = base.me
        var seasons = base.seasons
        var history = base.history
        var library = base.library
        for write in pending {
            let command = write.input.command
            let prior = me
            let next = me?.remote.next.episode
            if var drawn = me {
                SeriesMutations.apply(command, to: &drawn, newWatchedCount: write.newWatchedCount)
                me = drawn
            }
            for (number, var season) in seasons {
                SeriesMutations.apply(command, to: &season, nextEpisode: next, ownsNextUp: Self.ownsNextUp(number, prior))
                seasons[number] = season
            }
            if var drawn = history {
                SeriesMutations.apply(command, to: &drawn, nextEpisode: next)
                history = drawn
            }
            library = (library ?? LibraryPatch()).applying(command, me: me)
            // A Continue card a mark finishes (its last episode, nothing
            // more aired) is watched before any answer says so.
            if let card = continueCard {
                continueCard = SeriesMutations.applying(command, to: card)
                if continueCard == nil, command.marksWatched, !card.hasMoreAiredSeasons, library?.finished == nil {
                    library?.finished = true
                    library?.watching = false
                }
            }
        }
        continueCard = shownContinueCard
        let upNext = base.upNext
        let commands = pending.map(\.input.command)
        let changed = me != self.me || library != self.library
        if me != self.me { self.me = me }
        if seasons != self.seasons { self.seasons = seasons }
        if history != self.history { self.history = history }
        if library != self.library { self.library = library }
        if upNext != self.upNext { self.upNext = upNext }
        if commands != pendingCommands { pendingCommands = commands }
        if changed { onChange?() }
    }

    /// Whether a season's Next up moves with a write: the seasons up to the active one.
    private static func ownsNextUp(_ number: Int, _ me: SeriesMe?) -> Bool {
        guard number > 0 else { return false }
        if let active = me?.nextUp?.seasonNumber ?? me?.season {
            return number <= active
        }
        return true
    }

    /// How many of a mark's episodes aren't watched yet, so the progress
    /// counts each once.
    private func newlyWatched(_ command: SeriesMarkCommand) -> Int? {
        guard case let .markEpisodes(items) = command else { return nil }
        return items.count { item in
            let ref = item.ref
            if let tile = seasons[ref.seasonNumber]?.episode(numbered: ref.episodeNumber) {
                return !tile.mark.isWatched
            }
            if let episode = history?.seasons.first(where: { $0.seasonNumber == ref.seasonNumber })?
                .episodes.first(where: { $0.episodeNumber == ref.episodeNumber }) {
                return !episode.isWatched
            }
            return true
        }
    }

    /// The seasons a write changes, as far as the app can tell.
    private func touchedSeasons(_ command: SeriesMarkCommand) -> Set<Int> {
        switch command {
        case let .markScope(season, _), let .unmarkScope(season):
            season.map { [$0] } ?? Set(base.seasons.keys.filter { $0 > 0 })
        case .stopAt:
            Set(base.seasons.keys.filter { $0 > 0 })
        case .markNext:
            Set([base.me?.remote.next.episode?.seasonNumber].compactMap(\.self))
        case .setInList:
            []
        default:
            Set(command.refs.map(\.seasonNumber))
        }
    }

    /// A write the server saved without answering the series (a bulk
    /// write): drawn on the base as saved.
    func commit(_ command: SeriesMarkCommand, at clock: UInt64) {
        if var me = base.me {
            SeriesMutations.apply(command, to: &me)
            base.me = me
        }
        base.library = (base.library ?? LibraryPatch()).applying(command, me: base.me)
        if command.stops { base.upNext = .none }
        placedAt = clock
        epoch &+= 1
        redraw()
    }

    /// A lanes answer read after the store last placed it: the answer is
    /// the truth for its shelves now.
    func forgetPlacement(before clock: UInt64) {
        guard pending.isEmpty, placedAt <= clock, base.library != nil || base.upNext != .unknown else { return }
        base.library = nil
        base.upNext = .unknown
        redraw()
    }

    /// Forgets everything (the session ended).
    func reset() {
        base = Base()
        pending = []
        tail = nil
        abandoned = []
        owedSeasons = []
        owesHistory = false
        owesMe = false
        epoch &+= 1
        placedAt = 0
        continueCard = nil
        redraw()
    }
}

extension SeriesMarkCommand {
    /// A write whose dates or episodes the server picks, so the app's
    /// drawing of it is a guess until the history is read again.
    var isGuessedLocally: Bool {
        switch self {
        case .markNext, .stopAt: true
        case let .markEpisodes(items): items.contains { if case .release = $0.when { true } else { false } }
        default: false
        }
    }
}
