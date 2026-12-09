import Foundation

/// One series on one of the viewer's lists: the key of a list press in flight.
public struct ListKey: Hashable, Sendable {
    public let list: SeriesMarkCommand.ListKind
    public let seriesID: Int

    public init(_ list: SeriesMarkCommand.ListKind, _ seriesID: Int) {
        self.list = list
        self.seriesID = seriesID
    }
}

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
    /// Library, History, Stats), as the web's `toggleList` reads it: a press
    /// in flight, then the series' own answer (`liveSeriesMe`), then the
    /// viewer's library (`/home/me`, watchlist only), then what the item's
    /// own answer said (`fallback`).
    public func listState(_ list: SeriesMarkCommand.ListKind, seriesID: Int, fallback: Bool? = nil) -> ListState {
        let key = ListKey(list, seriesID)
        let viewer = homeViewer
        let busy = viewer.listValue(key) != nil
        guard phase == .signedIn else {
            return ListState(isOn: false, isBusy: false)
        }
        if let pending = viewer.listValue(key) {
            return ListState(isOn: pending, isBusy: busy)
        }
        if let live = liveSeriesMe[seriesID] {
            let on = list == .watchlist ? live.lists.watchlist : live.lists.favourite
            return ListState(isOn: on, isBusy: busy)
        }
        // The library answer itself, not `hasLibraryHint`: the persisted hint
        // and a failed first load carry no watchlist, and an empty set would
        // overrule an item that knows the series is on it.
        if list == .watchlist, viewer.homeMe != nil {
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
    /// shared plan (`SeriesAction`), then its writes through `SeriesWriter`,
    /// sending the value the control showed. The control shows the new value
    /// at once (`listState`) and the old one again if the write fails.
    @discardableResult
    public func pressList(
        _ list: SeriesMarkCommand.ListKind,
        seriesID: Int,
        region: String = Locale.appRegion,
        fallback: Bool? = nil,
        onError: @escaping @MainActor () -> Void
    ) -> ListPressOutcome {
        guard phase == .signedIn else { return .signIn }
        let state = listState(list, seriesID: seriesID, fallback: fallback)
        guard let isOn = state.isOn, !state.isBusy else { return .ignored }
        let plan: SeriesActionPlan = switch list {
        case .watchlist:
            SeriesAction.toggleWatchlist(
                currentlyOn: isOn,
                started: isStarted(seriesID),
                allWatched: isAllWatched(seriesID),
                quiet: true
            ).plan()
        case .favorites:
            SeriesAction.toggleFavourite(currentlyOn: isOn, quiet: true).plan()
        }
        guard case let .run(markPlan) = plan else {
            if case let .blocked(message) = plan { return .blocked(message) }
            return .ignored
        }
        let key = ListKey(list, seriesID)
        homeViewer.beginListWrite(key, value: !isOn)
        let writer = SeriesWriter(model: self, id: seriesID, region: region)
        Task {
            defer { homeViewer.endListWrite(key) }
            do throws(MarkingFailure) {
                try await writer.applyAll(markPlan.commands)
            } catch {
                onError()
            }
        }
        return .started
    }

    private func isStarted(_ seriesID: Int) -> Bool {
        if let live = liveSeriesMe[seriesID], live.started || live.allWatched { return true }
        return homeViewer.inProgressIds.contains(seriesID) || homeViewer.watchedIds.contains(seriesID)
    }

    private func isAllWatched(_ seriesID: Int) -> Bool {
        liveSeriesMe[seriesID]?.allWatched == true || homeViewer.watchedIds.contains(seriesID)
    }
}
