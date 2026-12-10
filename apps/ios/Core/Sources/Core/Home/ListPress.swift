import Foundation

/// What a list control shows: on or off, or not known yet (its ghost).
public struct ListState: Equatable, Sendable {
    /// Nil while the viewer's library hasn't loaded and the item carried no
    /// state of its own: the control draws its ghost.
    public var isOn: Bool?
    /// Its write is in flight.
    public var isBusy: Bool

    public init(isOn: Bool?, isBusy: Bool) {
        self.isOn = isOn
        self.isBusy = isBusy
    }
}

/// What a press did.
public enum ListPressOutcome: Equatable, Sendable {
    /// Signed out: the control asks to sign in.
    case signIn
    /// The plan refused it (adding a started series to the watchlist): its toast.
    case blocked(String)
    /// The state isn't known yet, or a write for it is in flight.
    case ignored
    /// The write left; `onError` runs if it fails.
    case started
}

extension AppModel {
    /// The one reading of a series' place on the viewer's watchlist or
    /// favourites, for every control (Home's capsule, every Profile lane,
    /// Library, History, Stats), as the web's `toggleList` reads it: the
    /// store's series (a press in flight drawn), then the viewer's library
    /// (`/home/me`, watchlist only), then what the item's own answer said
    /// (`fallback`).
    public func listState(_ list: SeriesMarkCommand.ListKind, seriesID: Int, fallback: Bool? = nil) -> ListState {
        guard phase == .signedIn else {
            return ListState(isOn: false, isBusy: false)
        }
        // Made on first read, so a press that starts later re-renders this control.
        let entry = seriesStore.entry(seriesID)
        let busy = entry.pendingValue(list) != nil
        if let pending = entry.pendingValue(list) {
            return ListState(isOn: pending, isBusy: busy)
        }
        if let me = entry.me {
            return ListState(isOn: list == .watchlist ? me.lists.watchlist : me.lists.favourite, isBusy: busy)
        }
        if let library = entry.library, let on = list == .watchlist ? library.watchlist : library.favourite {
            return ListState(isOn: on, isBusy: busy)
        }
        let viewer = homeViewer
        // The library answer itself, not `hasLibraryHint`: the persisted hint
        // and a failed first load carry no watchlist, and an empty set would
        // overrule an item that knows the series is on it.
        if list == .watchlist, viewer.answer != nil {
            return ListState(isOn: viewer.watchlistIds.contains(seriesID), isBusy: busy)
        }
        if let fallback {
            return ListState(isOn: fallback, isBusy: busy)
        }
        // Nothing to go on: a ghost until the library loads, then its set
        // (empty after a failed load: the button works, as "off").
        let known = list == .watchlist && viewer.hasLibraryHint && viewer.loadedOnce
        return ListState(isOn: known ? viewer.watchlistIds.contains(seriesID) : nil, isBusy: busy)
    }

    /// The one press for a series' watchlist or favourites control: the
    /// shared plan (`SeriesAction`), then its write through the store,
    /// which draws the new value at once and the old one again if it fails.
    @discardableResult
    public func pressList(
        _ list: SeriesMarkCommand.ListKind,
        seriesID: Int,
        fallback: Bool? = nil,
        onError: @escaping @MainActor () -> Void,
        onSignedOut: @escaping @MainActor () -> Void = {}
    ) -> ListPressOutcome {
        guard phase == .signedIn else { return .signIn }
        let state = listState(list, seriesID: seriesID, fallback: fallback)
        guard let isOn = state.isOn, !state.isBusy else { return .ignored }
        let plan: MarkPlanOutcome = switch list {
        case .watchlist:
            SeriesAction.toggleWatchlist(
                currentlyOn: isOn,
                started: isStarted(seriesID),
                allWatched: isAllWatched(seriesID)
            ).plan()
        case .favorites:
            SeriesAction.toggleFavourite(currentlyOn: isOn).plan()
        }
        switch plan {
        case let .blocked(message):
            return .blocked(message)
        case .nothing:
            return .ignored
        case let .run(markPlan):
            // Drawn before this returns: the control shows its new value at once.
            let press = seriesStore.start(seriesID, markPlan)
            Task {
                switch await press.value.outcome {
                case .failed: onError()
                case .signedOut: onSignedOut()
                case .saved, .savedUnread, .refused: break
                }
            }
            return .started
        }
    }

    public func isStarted(_ seriesID: Int) -> Bool {
        if let me = seriesStore.existing(seriesID)?.me, me.started || me.allWatched { return true }
        return homeViewer.inProgressIds.contains(seriesID) || homeViewer.watchedIds.contains(seriesID)
    }

    public func isAllWatched(_ seriesID: Int) -> Bool {
        seriesStore.existing(seriesID)?.me?.allWatched == true || homeViewer.watchedIds.contains(seriesID)
    }

    /// What the device knows of a series for a landing's mark control
    /// (`MarkControlState.drawn`): nil signed out or before the library is
    /// known. `pressed` once the series' own read or a write of this launch
    /// is in the store: that wins over the landing's read.
    public func markLocal(_ seriesID: Int) -> MarkControlState.Local? {
        guard phase == .signedIn else { return nil }
        let entry = seriesStore.existing(seriesID)
        let pressed = entry.map { $0.me != nil || !$0.pendingCommands.isEmpty || $0.placedAt > 0 } ?? false
        guard pressed || homeViewer.hasLibraryHint else { return nil }
        let membership: MarkControlState.Local.Membership = if isAllWatched(seriesID) {
            .watched
        } else if isStarted(seriesID) {
            .started
        } else if listState(.watchlist, seriesID: seriesID).isOn == true {
            .watchlist
        } else {
            .new
        }
        return .init(membership, pressed: pressed)
    }
}
