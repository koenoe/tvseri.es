import AuthenticationServices
import Core
import SwiftUI

/// Role-based long-press menu context for a series tile (`long-press-and-season-plan.md`).
enum SeriesMenuContext {
    case continueWatching(
        title: String = "",
        nextCode: String? = nil,
        nextTitle: String? = nil,
        onOpenRemote: (@MainActor () -> Void)? = nil,
        onOpenHistory: (@MainActor () -> Void)? = nil
    )
    case thisWeek(nextAired: Bool = true, onOpenHistory: (@MainActor () -> Void)? = nil)
    case discovery(onOpenHistory: (@MainActor () -> Void)? = nil)
    case premiere

    var allowsSignedOut: Bool {
        switch self {
        case .continueWatching, .thisWeek: false
        case .discovery, .premiere: true
        }
    }
}

private struct OpenSeriesHistoryKey: EnvironmentKey {
    static let defaultValue: (@MainActor @Sendable (Int) -> Void)? = nil
}

extension EnvironmentValues {
    /// Opens Watch History directly for a series ID from Home or Search tiles.
    var openSeriesHistory: (@MainActor @Sendable (Int) -> Void)? {
        get { self[OpenSeriesHistoryKey.self] }
        set { self[OpenSeriesHistoryKey.self] = newValue }
    }
}

extension View {
    /// Role-based long press on a series tile (`long-press-and-season-plan.md`):
    /// lifts ONLY the real tile with `.contentShape(.contextMenuPreview, shape)`,
    /// shows context-appropriate signed-in actions (hiding unavailable ones),
    /// and signed out offers only `Share series` + `Sign in to track` on
    /// Discovery / Premiere tiles.
    func seriesContextMenu(
        for seriesID: Int? = nil,
        context: SeriesMenuContext = .discovery(),
        in shape: some Shape
    ) -> some View {
        modifier(SeriesContextMenuModifier(seriesID: seriesID, context: context, shape: AnyShape(shape)))
    }
}

private struct SeriesContextMenuModifier: ViewModifier {
    let seriesID: Int?
    let context: SeriesMenuContext
    let shape: AnyShape

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        if model.phase != .signedIn && !context.allowsSignedOut {
            content
        } else {
            content
                .contentShape(.contextMenuPreview, shape)
                .contextMenu {
                    SeriesMenuKeys(seriesID: seriesID, context: context)
                }
        }
    }
}

struct SeriesMenuKeys: View {
    let seriesID: Int?
    var context: SeriesMenuContext = .discovery()

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.openSeriesHistory) private var openSeriesHistory
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        if model.phase != .signedIn {
            signedOutMenu
        } else if let seriesID {
            signedInMenu(seriesID: seriesID)
        }
    }

    @ViewBuilder
    private var signedOutMenu: some View {
        if context.allowsSignedOut {
            if let seriesID {
                shareButton(seriesID: seriesID)
            }
            Button {
                Task { await model.signIn(with: webAuthenticationSession) }
            } label: {
                Label("Sign in to track", systemImage: "person.crop.circle")
            }
            .disabled(model.isSigningIn)
        }
    }

    @ViewBuilder
    private func signedInMenu(seriesID: Int) -> some View {
        let region = Locale.current.region?.identifier ?? "US"
        let cached = model.liveSeriesMe[seriesID] ?? model.stored(.seriesMe(seriesID, region: region))
        let fav = cached?.lists.favourite == true
        let watchlist = cached?.lists.watchlist ?? model.homeViewer.watchlistIds.contains(seriesID)
        let started = (cached?.started == true)
            || model.homeViewer.inProgressIds.contains(seriesID)
            || model.homeViewer.watchedIds.contains(seriesID)
        let allWatched = (cached?.allWatched == true)
            || model.homeViewer.watchedIds.contains(seriesID)
        let historyHandler: (@MainActor () -> Void)? = openSeriesHistory.map { handler in
            { @MainActor in handler(seriesID) }
        }

        switch context {
        case let .continueWatching(title, nextCode, nextTitle, onOpenRemote, onOpenHistory):
            continueWatchingMenu(
                seriesID: seriesID,
                seriesTitle: title,
                cached: cached,
                fav: fav,
                nextCode: nextCode,
                nextTitle: nextTitle,
                onOpenRemote: onOpenRemote,
                onOpenHistory: onOpenHistory ?? historyHandler
            )
        case let .thisWeek(nextAired, onOpenHistory):
            thisWeekMenu(
                seriesID: seriesID,
                cached: cached,
                fav: fav,
                watchlist: watchlist,
                started: started,
                allWatched: allWatched,
                nextAired: nextAired,
                onOpenHistory: onOpenHistory ?? historyHandler
            )
        case let .discovery(onOpenHistory):
            discoveryMenu(
                seriesID: seriesID,
                cached: cached,
                fav: fav,
                watchlist: watchlist,
                started: started,
                allWatched: allWatched,
                onOpenHistory: onOpenHistory ?? historyHandler
            )
        case .premiere:
            premiereMenu(
                seriesID: seriesID,
                fav: fav,
                watchlist: watchlist,
                started: started,
                allWatched: allWatched
            )
        }
    }

    @ViewBuilder
    private func continueWatchingMenu(
        seriesID: Int,
        seriesTitle: String,
        cached: SeriesMe?,
        fav: Bool,
        nextCode: String?,
        nextTitle: String?,
        onOpenRemote: (@MainActor () -> Void)?,
        onOpenHistory: (@MainActor () -> Void)?
    ) -> some View {
        let resolvedTitle = seriesTitle.isEmpty ? "this series" : seriesTitle
        Section {
            if cached?.remote.next.disabled != true {
                let code = nextCode ?? cached?.remote.next.episode?.code
                let markLabel = code.map { "Mark \($0) watched" } ?? RemoteKey.watchedNext.title
                Button {
                    runAction(
                        seriesID: seriesID,
                        .markNext(nextEpisode: cached?.remote.next.episode, nextMeta: code ?? cached?.remote.next.meta)
                    )
                } label: {
                    Label {
                        Text(markLabel)
                        if let nextTitle, !nextTitle.isEmpty {
                            Text(nextTitle)
                        }
                    } icon: {
                        Glyph.eye20.systemImage(bold: legibility == .bold)
                    }
                }
            }
            if let onOpenRemote {
                Button {
                    onOpenRemote()
                } label: {
                    Label("Open Remote", systemImage: "ellipsis.circle")
                }
            }
            if let onOpenHistory {
                Button {
                    onOpenHistory()
                } label: {
                    Label("Edit watch history", systemImage: "clock.arrow.circlepath")
                }
            }
        }

        Section {
            favouriteButton(seriesID: seriesID, fav: fav)
            if let wait = cached?.remote.wait, !wait.disabled {
                waitButton(seriesID: seriesID, wait: wait)
            }
        }

        Section {
            if let snooze = cached?.remote.snooze, !snooze.disabled {
                let wasWait = cached?.remote.wait?.latched == true ? cached?.remote.wait?.seasonNumber : nil
                Button {
                    runAction(
                        seriesID: seriesID,
                        .toggleSnooze(
                            latched: snooze.latched,
                            previousUntil: snooze.snoozedUntil,
                            wasWaitingSeason: wasWait,
                            title: resolvedTitle
                        )
                    )
                } label: {
                    Label(
                        snooze.latched ? "Unsnooze" : "Snooze 3 months",
                        systemImage: snooze.latched ? "play.fill" : "pause.circle"
                    )
                }
            }
            if cached?.remote.stop.disabled != true {
                let stopLatched = cached?.remote.stop.latched == true
                let wasWait = cached?.remote.wait?.latched == true ? cached?.remote.wait?.seasonNumber : nil
                Button(role: stopLatched ? nil : .destructive) {
                    runAction(
                        seriesID: seriesID,
                        .toggleStop(
                            latched: stopLatched,
                            wasWaitingSeason: wasWait,
                            title: resolvedTitle,
                            meta: cached?.remote.stop.meta ?? ""
                        )
                    )
                } label: {
                    Label(
                        stopLatched ? "Watching again" : "Stop watching",
                        systemImage: stopLatched ? "play.fill" : "stop.circle"
                    )
                }
            }
        }

        Section {
            shareButton(seriesID: seriesID)
        }
    }

    @ViewBuilder
    private func thisWeekMenu(
        seriesID: Int,
        cached: SeriesMe?,
        fav: Bool,
        watchlist: Bool,
        started: Bool,
        allWatched: Bool,
        nextAired: Bool,
        onOpenHistory: (@MainActor () -> Void)?
    ) -> some View {
        Section {
            if nextAired, cached?.remote.next.disabled != true {
                let code = cached?.remote.next.episode?.code
                Button {
                    runAction(
                        seriesID: seriesID,
                        .markNext(nextEpisode: cached?.remote.next.episode, nextMeta: code ?? cached?.remote.next.meta)
                    )
                } label: {
                    Label {
                        Text(code.map { "Mark \($0) watched" } ?? "Mark next watched")
                    } icon: {
                        Glyph.eye20.systemImage(bold: legibility == .bold)
                    }
                }
            }
            if let onOpenHistory {
                Button {
                    onOpenHistory()
                } label: {
                    Label("Edit watch history", systemImage: "clock.arrow.circlepath")
                }
            }
        }

        let showWatchlist = !started || watchlist
        let wait = (cached?.remote.wait?.disabled == false) ? cached?.remote.wait : nil
        if showWatchlist || wait != nil {
            Section {
                if showWatchlist {
                    watchlistButton(seriesID: seriesID, watchlist: watchlist, started: started, allWatched: allWatched)
                }
                if let wait {
                    waitButton(seriesID: seriesID, wait: wait)
                }
            }
        }

        Section {
            shareButton(seriesID: seriesID)
        }
    }

    @ViewBuilder
    private func discoveryMenu(
        seriesID: Int,
        cached: SeriesMe?,
        fav: Bool,
        watchlist: Bool,
        started: Bool,
        allWatched: Bool,
        onOpenHistory: (@MainActor () -> Void)?
    ) -> some View {
        Section {
            if !started || watchlist {
                watchlistButton(seriesID: seriesID, watchlist: watchlist, started: started, allWatched: allWatched)
            }
            favouriteButton(seriesID: seriesID, fav: fav)
        }

        if !allWatched || (started && onOpenHistory != nil) {
            Section {
                if !allWatched {
                    if started {
                        let nextCode = cached?.remote.next.episode?.code
                        Button {
                            if let ep = cached?.remote.next.episode {
                                runAction(seriesID: seriesID, .markNext(nextEpisode: ep, nextMeta: ep.code))
                            } else {
                                runAction(
                                    seriesID: seriesID,
                                    .markNext(nextEpisode: nil, nextMeta: nil)
                                )
                            }
                        } label: {
                            Label {
                                Text(nextCode.map { "Mark \($0) watched" } ?? "Mark next watched")
                            } icon: {
                                Glyph.eye20.systemImage(bold: legibility == .bold)
                            }
                        }
                    } else {
                        Button {
                            runAction(seriesID: seriesID, .markUnstartedSeries)
                        } label: {
                            Label {
                                Text("Mark whole series watched")
                            } icon: {
                                Glyph.eye20.systemImage(bold: legibility == .bold)
                            }
                        }
                    }
                }
                if started, let onOpenHistory {
                    Button {
                        onOpenHistory()
                    } label: {
                        Label("Edit watch history", systemImage: "clock.arrow.circlepath")
                    }
                }
            }
        }

        Section {
            shareButton(seriesID: seriesID)
        }
    }

    @ViewBuilder
    private func premiereMenu(
        seriesID: Int,
        fav: Bool,
        watchlist: Bool,
        started: Bool,
        allWatched: Bool
    ) -> some View {
        Section {
            if !started || watchlist {
                watchlistButton(seriesID: seriesID, watchlist: watchlist, started: started, allWatched: allWatched)
            }
            favouriteButton(seriesID: seriesID, fav: fav)
        }
        Section {
            shareButton(seriesID: seriesID)
        }
    }

    private func favouriteButton(seriesID: Int, fav: Bool) -> some View {
        Button {
            runAction(seriesID: seriesID, .toggleFavourite(currentlyOn: fav))
        } label: {
            Label(
                fav ? "Remove from favourites" : "Add to favourites",
                systemImage: fav ? "heart.fill" : "heart"
            )
        }
    }

    private func watchlistButton(seriesID: Int, watchlist: Bool, started: Bool, allWatched: Bool) -> some View {
        Button {
            runAction(seriesID: seriesID, .toggleWatchlist(currentlyOn: watchlist, started: started, allWatched: allWatched))
        } label: {
            Label(
                watchlist ? "Remove from watchlist" : "Add to watchlist",
                systemImage: watchlist ? "bookmark.fill" : "bookmark"
            )
        }
    }

    private func waitButton(seriesID: Int, wait: SeriesMe.Remote.WaitKey) -> some View {
        Button {
            runAction(seriesID: seriesID, .toggleWaitToBinge(wait: wait))
        } label: {
            Label {
                Text(wait.label)
                if !wait.meta.isEmpty { Text(wait.meta) }
            } icon: {
                Glyph.binge13.systemImage(bold: legibility == .bold)
            }
        }
    }

    @ViewBuilder
    private func shareButton(seriesID: Int) -> some View {
        if let url = model.webURL("/\(seriesID)") {
            ShareLink(item: url) {
                Label("Share series", systemImage: "square.and.arrow.up")
            }
        }
    }

    private func runAction(seriesID: Int, _ action: SeriesAction) {
        switch action.plan() {
        case let .blocked(message):
            toast?.show(message)
        case let .run(command, message, undo):
            Task {
                do {
                    _ = try await model.applyMutation(seriesID, command: command)
                    if let message {
                        if let undo {
                            toast?.show(message, undoLabel: "Undo") {
                                do {
                                    _ = try await model.applyMutation(seriesID, command: undo)
                                } catch {
                                    toast?.show(MarkingCopy.errorMessage, isError: true)
                                }
                            }
                        } else {
                            toast?.show(message)
                        }
                    }
                } catch {
                    toast?.show(MarkingCopy.errorMessage, isError: true)
                }
            }
        }
    }
}
