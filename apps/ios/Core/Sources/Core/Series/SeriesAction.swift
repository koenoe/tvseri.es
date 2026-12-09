import Foundation

/// The series-level presses every surface shares (`SeriesScreen`,
/// `RemoteKeys`, `SeriesContextMenu`, `WatchlistCapsule`): their guards and
/// their writes. The toast and Undo come back with the answer.
public enum SeriesAction: Sendable, Equatable {
    /// `quiet`: the hero's heart, which shows its own state; elsewhere the
    /// toast names the change (the web's `toggleList` with `announce`).
    case toggleFavourite(currentlyOn: Bool, quiet: Bool = true)
    case toggleWatchlist(currentlyOn: Bool, started: Bool, allWatched: Bool = false, quiet: Bool = true)
    /// "Mark whole series watched" on a series with nothing watched yet.
    case markUnstartedSeries
    case markNext
    case toggleWaitToBinge(wait: SeriesMe.Remote.WaitKey)
    case toggleSnooze(latched: Bool)
    case toggleStop(latched: Bool)

    public func plan() -> MarkPlanOutcome {
        switch self {
        case let .toggleFavourite(currentlyOn, quiet):
            return .run(MarkPlan(commands: [.setInList(list: .favorites, value: !currentlyOn)], quiet: quiet))

        case let .toggleWatchlist(currentlyOn, started, allWatched, quiet):
            // The API parks the watchlist entry of a started series: the web
            // says so instead of saving one (`createToggleList`).
            if !currentlyOn && allWatched {
                return .blocked(message: MarkingCopy.seenMessage)
            }
            if !currentlyOn && started {
                return .blocked(message: MarkingCopy.startedMessage)
            }
            return .run(MarkPlan(commands: [.setInList(list: .watchlist, value: !currentlyOn)], quiet: quiet))

        case .markUnstartedSeries:
            return .run(MarkPlan(commands: [.markScope(seasonNumber: nil, when: .now)]))

        case .markNext:
            // The server words mark-next as the web's Mark next.
            return .run(MarkPlan(commands: [.markNext]))

        case let .toggleWaitToBinge(wait):
            let patch: SeriesMarkCommand.PrefsPatch = wait.latched
                ? .init(waitSeason: .null)
                : .init(waitSeason: .some(wait.seasonNumber))
            return .run(MarkPlan(commands: [.prefs(patch)]))

        case let .toggleSnooze(latched):
            return .run(MarkPlan(commands: [.prefs(.init(paused: .some(latched ? "keep" : "snooze")))]))

        case let .toggleStop(latched):
            return .run(MarkPlan(commands: [.prefs(.init(paused: .some(latched ? "keep" : "stop")))]))
        }
    }
}
