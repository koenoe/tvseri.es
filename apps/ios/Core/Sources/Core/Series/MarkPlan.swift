import Foundation

/// One press, worked out before it runs: the writes, the toast's words, the
/// Undo that puts back exactly what the writes change, and the follow-up the
/// toast may offer ("Mark the 3 before too", "Use release dates").
public struct MarkPlan: Sendable, Equatable {
    public enum FollowUp: Sendable, Equatable {
        /// "Mark the N before too": the open episodes before the one marked.
        case beforeToo([Episode.Ref])
        /// "Use release dates": re-date the episodes the press marked with
        /// their air days; `what` names them in the toast ("the whole series").
        case releaseDates([Episode.Ref], what: String)

        public var label: String {
            switch self {
            case let .beforeToo(refs): MarkingCopy.beforeTooLabel(count: refs.count)
            case .releaseDates: MarkingCopy.useReleaseDates
            }
        }
    }

    /// The episodes the plan writes, for the double-tap guard.
    public let refs: Set<Episode.Ref>
    public let commands: [SeriesMarkCommand]
    public let undo: [SeriesMarkCommand]
    /// The toast's words; nil for a quiet toggle (the hero's Favourites and
    /// Watchlist, Watching again), which says something only when it fails.
    public let message: String?
    public let followUp: FollowUp?

    public init(
        refs: Set<Episode.Ref> = [],
        commands: [SeriesMarkCommand],
        undo: [SeriesMarkCommand] = [],
        message: String?,
        followUp: FollowUp? = nil
    ) {
        self.refs = refs
        self.commands = commands
        self.undo = undo
        self.message = message
        self.followUp = followUp
    }

    /// True for a whole-series or whole-season press: one runs at a time on a page.
    public var isScope: Bool {
        commands.contains { command in
            switch command {
            case .markScope, .unmarkScope: true
            default: false
            }
        }
    }

    /// The same writes from the states as they were (`prior`).
    public init(
        prior: [EpisodeState],
        commands: [SeriesMarkCommand],
        message: String?,
        followUp: FollowUp? = nil
    ) {
        self.init(
            refs: Set(prior.map(\.ref)),
            commands: commands,
            undo: SeriesUndo.commands(restoring: prior, after: commands),
            message: message,
            followUp: followUp
        )
    }

    // MARK: One episode

    /// The episode toggle every surface shares (wall tile, episode sheet,
    /// context menu): a watched episode is unmarked; an open or skipped one is
    /// marked Just now (a mark clears the skip), and an open one with open
    /// episodes before it in its season offers to mark those too, unless the
    /// member said never to ask (`neverAskBefore`) or it is a special, which
    /// has no order to catch up on.
    public static func toggle(
        _ episode: EpisodeState,
        title: String?,
        openBefore: [Episode.Ref],
        neverAskBefore: Bool
    ) -> MarkPlan {
        let what = MarkingCopy.episodeLabel(episode.ref, title: title)
        if episode.mark.isWatched {
            return MarkPlan(
                prior: [episode],
                commands: [.unmarkEpisodes([episode.ref])],
                message: MarkingCopy.unmarkedMessage(what)
            )
        }
        let asks = episode.ref.seasonNumber > 0
            && episode.mark != .skipped
            && !neverAskBefore
            && !openBefore.isEmpty
        return MarkPlan(
            prior: [episode],
            commands: [.markEpisodes([.init(ref: episode.ref, when: .now)])],
            message: MarkingCopy.markedMessage(what: what, when: "Just now"),
            followUp: asks ? .beforeToo(openBefore) : nil
        )
    }

    /// A Profile lane's eye on one episode of `series`: marks it Just now, or
    /// takes back the lane's own mark, the toast naming the series.
    public static func laneToggle(_ episode: EpisodeState, series: String) -> MarkPlan {
        let what = "\(series) \(episode.ref.code)"
        if episode.mark.isWatched {
            return MarkPlan(prior: [episode], commands: [.unmarkEpisodes([episode.ref])], message: MarkingCopy.unmarkedMessage(what))
        }
        return MarkPlan(
            prior: [episode],
            commands: [.markEpisodes([.init(ref: episode.ref, when: .now)])],
            message: MarkingCopy.markedMessage(what: what, when: "Just now")
        )
    }

    /// A Profile lane's run up to an episode of `series` (open), marked Just now.
    public static func laneRun(_ refs: [Episode.Ref], series: String) -> MarkPlan {
        MarkPlan(
            prior: refs.map(EpisodeState.open),
            commands: [.markEpisodes(refs.map { .init(ref: $0, when: .now) })],
            message: MarkingCopy.markedMessage(what: "\(series) \(MarkingCopy.episodeRun(refs))", when: "Just now")
        )
    }

    /// "Mark the N before too": marks `refs` (open) Just now; Undo unmarks them.
    public static func beforeToo(_ refs: [Episode.Ref]) -> MarkPlan {
        MarkPlan(
            prior: refs.map(EpisodeState.open),
            commands: [.markEpisodes(refs.map { .init(ref: $0, when: .now) })],
            message: MarkingCopy.markedMessage(what: MarkingCopy.beforeWhat(count: refs.count), when: "Just now")
        )
    }

    /// Dates (or marks) one episode with `when`; Undo puts its old record back.
    public static func date(_ episode: EpisodeState, title: String?, when: MarkWhen, now: Date = .now) -> MarkPlan {
        MarkPlan(
            prior: [episode],
            commands: [.markEpisodes([.init(ref: episode.ref, when: when)])],
            message: MarkingCopy.markedMessage(what: MarkingCopy.episodeLabel(episode.ref, title: title), when: when.label(now: now))
        )
    }

    /// Skips an episode (unmarking it first when watched), or unskips a skipped one.
    public static func toggleSkip(_ episode: EpisodeState, title: String?) -> MarkPlan {
        let what = MarkingCopy.episodeLabel(episode.ref, title: title)
        if episode.mark == .skipped {
            return MarkPlan(
                prior: [episode],
                commands: [.prefs(.init(unskip: [episode.ref.code]))],
                message: MarkingCopy.unskippedMessage(what)
            )
        }
        let unmark: [SeriesMarkCommand] = episode.mark.isWatched ? [.unmarkEpisodes([episode.ref])] : []
        return MarkPlan(
            prior: [episode],
            commands: unmark + [.prefs(.init(skip: [episode.ref.code]))],
            message: MarkingCopy.skippedMessage(what)
        )
    }

    // MARK: Many episodes

    /// "Use release dates" after a mark: re-dates only the episodes that
    /// press marked (`prior`: their states now), each with its air day.
    public static func releaseDates(_ prior: [EpisodeState], what: String, timeZone: TimeZone = .current) -> MarkPlan {
        let watched = prior.filter { $0.mark.isWatched }
        return MarkPlan(
            prior: watched,
            commands: [.markEpisodes(watched.map { .init(ref: $0.ref, when: .localRelease(timeZone: timeZone)) })],
            message: MarkingCopy.markedMessage(what: what, when: "Release dates")
        )
    }
}

/// What a scope press asks for.
public enum ScopeIntent: Sendable, Equatable {
    /// The eye and "Mark all": marks what is open, or unmarks it all when nothing is.
    case toggle
    /// "I don't remember when", "Finished it all": marks only; a finished series stays as it is.
    case mark
    /// A confirmed "Unmark all" / "Unmark season": unmarks whatever is watched.
    case unmark
}

/// A press that may have nothing to do: `blocked` says why in a toast.
public enum MarkPlanOutcome: Sendable, Equatable {
    case run(MarkPlan)
    case blocked(message: String)
    /// Nothing aired in the scope: the press does nothing, silently.
    case nothing
}

extension SeriesHistory {
    /// The whole series (`season == nil`, regular seasons) or one season, as
    /// the web's `toggleScope`: marks everything open with `when`, skipped
    /// left skipped; with nothing open and something watched, unmarks it all.
    /// Undo touches only what the press changed, so a mark's Undo keeps what
    /// was watched before it and an unmark's Undo restores each record as it
    /// was. `.mark` only marks (the web's `markSeen` and "Finished it all"): a
    /// finished series is left as it is and says so; `.unmark` only unmarks.
    public func scopePlan(season: Int?, when: ScopeMarkWhen = .now, intent: ScopeIntent = .toggle, now: Date = .now) -> MarkPlanOutcome {
        let what = season.map { "Season \($0)" } ?? MarkingCopy.wholeShow
        let groups = seasons.filter { group in season.map { group.seasonNumber == $0 } ?? (group.seasonNumber > 0) }
        let prior = groups.flatMap { group in group.episodes.map { $0.state(season: group.seasonNumber, now: now) } }
        let open = prior.filter { $0.mark.isOpen }
        let watched = prior.filter { $0.mark.isWatched }
        let skippedOnly: MarkPlanOutcome = prior.contains { $0.mark == .skipped }
            ? .blocked(message: MarkingCopy.allSkippedMessage(season: season.map { "Season \($0)" }))
            : .nothing
        if intent == .unmark || open.isEmpty {
            if !watched.isEmpty, intent == .mark {
                return season == nil ? .blocked(message: MarkingCopy.seenMessage) : .nothing
            }
            if !watched.isEmpty {
                return .run(MarkPlan(
                    prior: watched,
                    commands: [.unmarkScope(seasonNumber: season)],
                    message: MarkingCopy.unmarkedMessage(what)
                ))
            }
            return intent == .unmark ? .nothing : skippedOnly
        }
        let whenText: String
        let offersRelease: Bool
        switch when {
        case .now:
            whenText = "Just now"
            offersRelease = true
        case .unknown:
            whenText = "Don’t remember"
            offersRelease = true
        case let .date(ms):
            whenText = RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: now, capital: true)
            offersRelease = false
        }
        let refs = open.map(\.ref)
        return .run(MarkPlan(
            prior: open,
            commands: [.markScope(seasonNumber: season, when: when)],
            message: MarkingCopy.markedMessage(what: what, when: whenText),
            followUp: MarkingCopy.offersReleaseDates(refsCount: refs.count, isNowOrUnknown: offersRelease)
                ? .releaseDates(refs, what: what)
                : nil
        ))
    }
}
