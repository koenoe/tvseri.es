import Foundation

/// One press, worked out before it runs: its writes, the button they came
/// from (so the server words the toast as the web does) and the follow-up
/// the toast may offer ("Mark the 3 before too", "Use release dates"). The
/// toast's words and the Undo come back with the answer.
public struct MarkPlan: Sendable, Equatable {
    public enum FollowUp: Sendable, Equatable {
        /// "Mark the N before too": the open episodes before the one marked.
        case beforeToo([Episode.Ref])
        /// "Use release dates": re-date the episodes the press marked with
        /// their air days, named as the press named them (`via`).
        case releaseDates([Episode.Ref], seasonNumber: Int? = nil, wholeSeries: Bool = false)

        public var label: String {
            switch self {
            case let .beforeToo(refs): MarkingCopy.beforeTooLabel(count: refs.count)
            case .releaseDates: MarkingCopy.useReleaseDates
            }
        }
    }

    /// The episodes the plan writes, for the double-tap guard.
    public let refs: Set<Episode.Ref>
    public let inputs: [SeriesMarkInput]
    /// No toast once it saves (the hero's heart and bookmark, which show
    /// their own state); a failure still says so.
    public let quiet: Bool
    public let followUp: FollowUp?

    public init(inputs: [SeriesMarkInput], refs: Set<Episode.Ref>? = nil, quiet: Bool = false, followUp: FollowUp? = nil) {
        self.inputs = inputs
        self.refs = refs ?? Set(inputs.flatMap(\.command.refs))
        self.quiet = quiet
        self.followUp = followUp
    }

    /// `commands` in order, the first one carrying the button (`via`).
    public init(commands: [SeriesMarkCommand], via: MarkVia? = nil, refs: Set<Episode.Ref>? = nil, quiet: Bool = false, followUp: FollowUp? = nil) {
        let inputs = commands.enumerated().map { index, command in
            SeriesMarkInput(command, via: index == 0 ? via : nil)
        }
        self.init(inputs: inputs, refs: refs, quiet: quiet, followUp: followUp)
    }

    public var commands: [SeriesMarkCommand] { inputs.map(\.command) }

    /// True for a whole-series or whole-season press: one runs at a time on a page.
    public var isScope: Bool { commands.contains(where: \.isScope) }

    // MARK: One episode

    /// The episode toggle every surface shares (wall tile, episode sheet,
    /// context menu, a Profile lane's eye): a watched episode is unmarked;
    /// an open or skipped one is marked Just now (a mark clears the skip),
    /// and an open one with open episodes before it in its season offers to
    /// mark those too, unless the member said never to ask (`neverAskBefore`)
    /// or it is a special, which has no order to catch up on.
    public static func toggle(_ episode: EpisodeState, openBefore: [Episode.Ref] = [], neverAskBefore: Bool = true) -> MarkPlan {
        if episode.mark.isWatched {
            return MarkPlan(commands: [.unmarkEpisodes([episode.ref])])
        }
        let asks = episode.ref.seasonNumber > 0
            && episode.mark != .skipped
            && !neverAskBefore
            && !openBefore.isEmpty
        return MarkPlan(
            commands: [.markEpisodes([.init(ref: episode.ref, when: .now)])],
            followUp: asks ? .beforeToo(openBefore) : nil
        )
    }

    /// "Mark the N before too": marks `refs` Just now.
    public static func beforeToo(_ refs: [Episode.Ref]) -> MarkPlan {
        MarkPlan(commands: [.markEpisodes(refs.map { .init(ref: $0, when: .now) })], via: .beforeToo)
    }

    /// Dates (or marks) episodes with a picker answer (`choice` names it).
    public static func date(_ refs: [Episode.Ref], when: MarkWhen, choice: MarkVia.When) -> MarkPlan {
        MarkPlan(
            commands: [.markEpisodes(refs.map { .init(ref: $0, when: when) })],
            via: .markEpisodes(when: choice)
        )
    }

    /// Skips an episode (unmarking it first when watched), or unskips a skipped one.
    public static func toggleSkip(_ episode: EpisodeState) -> MarkPlan {
        if episode.mark == .skipped {
            return MarkPlan(commands: [.prefs(.init(unskip: [episode.ref.code]))])
        }
        let unmark: [SeriesMarkCommand] = episode.mark.isWatched ? [.unmarkEpisodes([episode.ref])] : []
        return MarkPlan(commands: unmark + [.prefs(.init(skip: [episode.ref.code]))])
    }

    // MARK: Many episodes

    /// "Use release dates" after a mark: re-dates the episodes that press
    /// marked, each with its air day.
    public static func releaseDates(_ refs: [Episode.Ref], seasonNumber: Int?, wholeSeries: Bool, timeZone: TimeZone = .current) -> MarkPlan {
        MarkPlan(
            commands: [.markEpisodes(refs.map { .init(ref: $0, when: .localRelease(timeZone: timeZone)) })],
            via: .markEpisodes(when: .release, seasonNumber: seasonNumber, wholeSeries: wholeSeries)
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
    /// `.mark` only marks (the web's `markSeen` and "Finished it all"): a
    /// finished series is left as it is and says so; `.unmark` only unmarks.
    /// `via` names the button when it isn't the scope's own eye.
    public func scopePlan(season: Int?, when: ScopeMarkWhen = .now, intent: ScopeIntent = .toggle, via: MarkVia? = nil) -> MarkPlanOutcome {
        let groups = seasons.filter { group in season.map { group.seasonNumber == $0 } ?? (group.seasonNumber > 0) }
        let prior = groups.flatMap { group in group.episodes.map { $0.state(season: group.seasonNumber) } }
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
                return .run(MarkPlan(commands: [.unmarkScope(seasonNumber: season)], refs: Set(watched.map(\.ref))))
            }
            return intent == .unmark ? .nothing : skippedOnly
        }
        let refs = open.map(\.ref)
        let offersRelease = switch when {
        case .now, .unknown: refs.count > 1
        case .date: false
        }
        return .run(MarkPlan(
            commands: [.markScope(seasonNumber: season, when: when)],
            via: via,
            refs: Set(refs),
            followUp: offersRelease ? .releaseDates(refs, seasonNumber: season, wholeSeries: season == nil) : nil
        ))
    }
}
