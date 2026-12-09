import Foundation

/// Undo, as the web's (`lib/marking/state.ts` `restoreOps`): it puts back
/// exactly the episodes a press changed, as they were before it. A watched
/// one gets its own record back (date, no-date flag and where it came from,
/// as a `restore`), one the press marked is unmarked, and skips return or
/// go. Episodes the press left alone are never touched, so Undo of a
/// whole-series mark keeps what was watched before it, and Undo of an unmark
/// never re-dates anything.
public enum SeriesUndo {
    /// The commands that undo `press` for the episodes in `prior` (their
    /// states before it). Scope commands reach every listed episode in their
    /// scope, so pass the whole history for a scope press.
    public static func commands(
        restoring prior: [EpisodeState],
        after press: [SeriesMarkCommand]
    ) -> [SeriesMarkCommand] {
        var after = Dictionary(prior.map { ($0.ref, Outcome($0.mark)) }, uniquingKeysWith: { first, _ in first })
        let codes = Dictionary(prior.map { ($0.ref.code, $0.ref) }, uniquingKeysWith: { first, _ in first })
        let priorRecords = Dictionary(prior.map { ($0.ref, $0.record) }, uniquingKeysWith: { first, _ in first })

        for command in press {
            switch command {
            case let .markEpisodes(items):
                for item in items {
                    let ref = Episode.Ref(seasonNumber: item.seasonNumber, episodeNumber: item.episodeNumber)
                    guard let current = after[ref], current != .unaired else { continue }
                    // Putting back the very record it had changes nothing.
                    if case let .restore(record) = item.when, current == .watched, priorRecords[ref] == record {
                        continue
                    }
                    after[ref] = .rewatched
                }
            case let .unmarkEpisodes(refs):
                for ref in refs where after[ref]?.isWatched == true {
                    after[ref] = .open
                }
            case let .markScope(season, _):
                // The API adds only what is open: watched keeps its date, skipped stays skipped.
                for (ref, outcome) in after where outcome == .open && inScope(ref, season) {
                    after[ref] = .rewatched
                }
            case let .unmarkScope(season):
                for (ref, outcome) in after where outcome.isWatched && inScope(ref, season) {
                    after[ref] = .open
                }
            case let .prefs(patch):
                for code in patch.skip ?? [] {
                    if let ref = codes[code], after[ref] != .unaired { after[ref] = .skipped }
                }
                for code in patch.unskip ?? [] {
                    if let ref = codes[code], after[ref] == .skipped { after[ref] = .open }
                }
            case .markNext, .setInList:
                break
            }
        }

        var restores: [SeriesMarkCommand.EpisodeMarkItem] = []
        var unmark: [Episode.Ref] = []
        var skip: [String] = []
        var unskip: [String] = []
        for state in prior {
            guard let final = after[state.ref] else { continue }
            let was = Outcome(state.mark)
            guard final != was else { continue }
            switch was {
            case .watched:
                // A restored record clears a skip by itself (a mark always does).
                if let record = state.record {
                    restores.append(.init(ref: state.ref, when: .restore(record)))
                }
            case .open, .unaired:
                if final.isWatched { unmark.append(state.ref) }
                if final == .skipped { unskip.append(state.ref.code) }
            case .skipped:
                if final.isWatched { unmark.append(state.ref) }
                skip.append(state.ref.code)
            case .rewatched:
                break
            }
        }

        var undo: [SeriesMarkCommand] = []
        if !restores.isEmpty { undo.append(.markEpisodes(restores)) }
        if !unmark.isEmpty { undo.append(.unmarkEpisodes(unmark)) }
        if !skip.isEmpty || !unskip.isEmpty {
            undo.append(.prefs(.init(skip: skip.isEmpty ? nil : skip, unskip: unskip.isEmpty ? nil : unskip)))
        }
        return undo
    }

    /// `undo` with the stop or wait the press ended put back, as the web's
    /// Undo (`stopRestoredBy`, `waitRestoredBy`): a new watch of a regular
    /// episode ends a stop (as Keep) and the wait for its season, in the same
    /// request. `before` is the member's state before the press, `after` the
    /// server's answer to it. The stop goes back last, once the records are
    /// back: the API places it at the last watch and keeps the stored date
    /// when that is the same place (`placeStop`), so the place and month come
    /// back as they were without the app sending them.
    public static func restoring(
        _ undo: [SeriesMarkCommand],
        before: SeriesMe?,
        after: SeriesMe?
    ) -> [SeriesMarkCommand] {
        guard let before, let after else { return undo }
        let setsPaused = undo.contains { if case let .prefs(patch) = $0 { patch.paused != .unchanged } else { false } }
        let setsWait = undo.contains { if case let .prefs(patch) = $0 { patch.waitSeason != .unchanged } else { false } }
        var patch = SeriesMarkCommand.PrefsPatch()
        if !setsPaused, before.remote.stop.latched, !after.remote.stop.latched {
            patch.paused = .some("stop")
        }
        if !setsWait, let wait = before.remote.wait, wait.latched, after.remote.wait?.latched != true {
            patch.waitSeason = .some(wait.seasonNumber)
        }
        return patch == SeriesMarkCommand.PrefsPatch() ? undo : undo + [.prefs(patch)]
    }

    /// A whole-series scope is the regular seasons (the API's rule); a season scope is that season.
    private static func inScope(_ ref: Episode.Ref, _ season: Int?) -> Bool {
        season.map { ref.seasonNumber == $0 } ?? (ref.seasonNumber > 0)
    }

    /// Where an episode ends up after a press.
    private enum Outcome: Equatable {
        /// Watched with its prior record untouched.
        case watched
        /// Watched with a record the press wrote (a new mark or a new date).
        case rewatched
        case open
        case skipped
        case unaired

        init(_ mark: EpisodeMark) {
            switch mark {
            case .watched, .undated: self = .watched
            case .skipped: self = .skipped
            case .unaired: self = .unaired
            case .open, .next, .unknown: self = .open
            }
        }

        var isWatched: Bool { self == .watched || self == .rewatched }
    }
}
