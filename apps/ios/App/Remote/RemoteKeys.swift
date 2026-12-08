import AuthenticationServices
import Core
import SwiftUI

/// The Remote's keys:
/// - Signed out: `RemoteKey.signedOut` (Watched next episode, Edit watch
///   history, Add to favourites, Add to watchlist), each asking to sign in.
/// - Signed in: live keys from `page.me.remote` — BigKey with Next up still &
///   title, Edit watch history, Favourites & Watchlist toggles, optional
///   Season `Wait to binge`, and `This series` Snooze + Stopped watching.
struct RemoteKeys: View {
    var page: SeriesPage? = nil
    var toast: ToastCenter? = nil
    var onOpenHistory: (() -> Void)? = nil
    var onClose: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var pressed: RemoteKey?
    @State private var pendingAction: MemberAction?
    @State private var confirmingStop = false
    @State private var successTick = 0
    @State private var selectionTick = 0

    private enum MemberAction: Hashable {
        case next
        case favourite
        case watchlist
        case wait
        case snooze
        case stop
    }

    var body: some View {
        if model.phase == .signedIn, let page {
            Group {
                if let me = page.me {
                    memberKeys(page: page, me: me)
                } else if page.meFailed {
                    unavailableKeys(page: page)
                } else {
                    loadingMemberKeys(page: page)
                }
            }
            .sensoryFeedback(.success, trigger: successTick)
            .sensoryFeedback(.selection, trigger: selectionTick)
        } else {
            signedOutKeys
        }
    }

    private func loadingMemberKeys(page: SeriesPage) -> some View {
        VStack(spacing: Spacing.s8) {
            BigKey(
                title: LocalizedStringResource(stringLiteral: "Checking…"),
                glyph: .eye20,
                state: .pending
            ) {}

            KeyRow {
                KeyButton(
                    title: .editWatchHistory,
                    glyph: .history20,
                    state: .ready
                ) {
                    if let onOpenHistory {
                        onOpenHistory()
                    } else {
                        onClose?()
                    }
                }
                KeyButton(title: .addToFavourites, glyph: .heart20, state: .off) {}
                KeyButton(title: .addToWatchlist, glyph: .bookmark20, state: .off) {}
            }

            SectionHead(title: Text("This series"), systemName: "stop.circle")

            KeyRow {
                KeyButton(
                    title: LocalizedStringResource(stringLiteral: "Snooze"),
                    systemName: "pause.circle",
                    meta: "Checking…",
                    state: .off
                ) {}
                KeyButton(
                    title: LocalizedStringResource(stringLiteral: "Stop watching"),
                    systemName: "stop.circle",
                    meta: "Checking…",
                    state: .off
                ) {}
            }
        }
    }

    private func unavailableKeys(page: SeriesPage) -> some View {
        VStack(spacing: Spacing.s8) {
            BigKey(
                title: LocalizedStringResource(stringLiteral: "Your progress didn’t load"),
                glyph: .eye20,
                meta: "Tap to try again",
                state: .ready
            ) {
                Task { await page.retryMe() }
            }

            KeyRow {
                KeyButton(
                    title: .editWatchHistory,
                    glyph: .history20,
                    state: .ready
                ) {
                    if let onOpenHistory {
                        onOpenHistory()
                    } else {
                        onClose?()
                    }
                }
                KeyButton(title: .addToFavourites, glyph: .heart20, state: .off) {}
                KeyButton(title: .addToWatchlist, glyph: .bookmark20, state: .off) {}
            }

            SectionHead(title: Text("This series"), systemName: "stop.circle")

            KeyRow {
                KeyButton(
                    title: LocalizedStringResource(stringLiteral: "Snooze"),
                    systemName: "pause.circle",
                    meta: "Your progress didn’t load",
                    state: .off
                ) {}
                KeyButton(
                    title: LocalizedStringResource(stringLiteral: "Stop watching"),
                    systemName: "stop.circle",
                    meta: "Your progress didn’t load",
                    state: .off
                ) {}
            }
        }
    }

    // MARK: - Signed in

    private func memberKeys(page: SeriesPage, me: SeriesMe) -> some View {
        let remote = me.remote
        let seriesTitle = page.series?.title ?? "this series"
        let nextState: RemoteKeyState = pendingAction == .next
            ? .pending
            : remote.next.disabled ? .off : .ready
        let favState: RemoteKeyState = pendingAction == .favourite
            ? .pending
            : me.lists.favourite ? .on : .ready
        let watchState: RemoteKeyState = pendingAction == .watchlist
            ? .pending
            : me.lists.watchlist ? .on : .ready
        let markingTitle: String = if let code = remote.next.episode?.code {
            "Marking \(code)…"
        } else {
            "Marking…"
        }

        return VStack(spacing: Spacing.s8) {
            BigKey(
                title: LocalizedStringResource(stringLiteral: pendingAction == .next ? markingTitle : remote.next.label),
                glyph: .eye20,
                meta: remote.next.meta.isEmpty ? nil : remote.next.meta,
                estimate: remote.next.estimate,
                still: remote.next.still ?? "",
                state: nextState
            ) {
                run(
                    .next,
                    page: page,
                    action: .markNext(nextEpisode: remote.next.episode, nextMeta: remote.next.meta),
                    isSuccessHaptic: true,
                    closeOnSuccess: true
                )
            }
            .keyboardShortcut("n", modifiers: [])

            KeyRow {
                KeyButton(
                    title: .editWatchHistory,
                    glyph: .history20,
                    state: .ready
                ) {
                    // DESIGN.md: host owns closing Remote before presenting Watch History.
                    if let onOpenHistory {
                        onOpenHistory()
                    } else {
                        onClose?()
                    }
                }
                .keyboardShortcut("e", modifiers: [])

                KeyButton(
                    title: LocalizedStringResource(
                        stringLiteral: me.lists.favourite ? "Remove from favourites" : "Add to favourites"
                    ),
                    glyph: me.lists.favourite ? .heartFilled24 : .heart20,
                    state: favState,
                    isToggle: true
                ) {
                    run(.favourite, page: page, action: .toggleFavourite(currentlyOn: me.lists.favourite))
                }
                .keyboardShortcut("f", modifiers: [])

                KeyButton(
                    title: LocalizedStringResource(
                        stringLiteral: me.lists.watchlist ? "Remove from watchlist" : "Add to watchlist"
                    ),
                    glyph: me.lists.watchlist ? .bookmarkFilled24 : .bookmark20,
                    state: watchState,
                    isToggle: true
                ) {
                    run(
                        .watchlist,
                        page: page,
                        action: .toggleWatchlist(
                            currentlyOn: me.lists.watchlist,
                            started: me.started,
                            allWatched: me.allWatched
                        )
                    )
                }
                .keyboardShortcut("w", modifiers: [])
            }

            if let wait = remote.wait {
                SectionHead(
                    title: Text(verbatim: "Season \(wait.seasonNumber)"),
                    glyph: .season13,
                    note: Text("Airing weekly")
                )
                KeyRow {
                    let waitState: RemoteKeyState = pendingAction == .wait
                        ? .pending
                        : wait.disabled ? .off : wait.latched ? .on : .ready
                    KeyButton(
                        title: LocalizedStringResource(stringLiteral: wait.label),
                        glyph: .binge13,
                        meta: pendingAction == .wait ? "Saving…" : wait.meta,
                        kind: .wide,
                        state: waitState,
                        isToggle: true
                    ) {
                        run(.wait, page: page, action: .toggleWaitToBinge(wait: wait, title: seriesTitle))
                    }
                    .keyboardShortcut("b", modifiers: [])
                }
            }

            SectionHead(title: Text("This series"), systemName: "stop.circle")

            KeyRow {
                let snooze = remote.snooze
                let snoozeState: RemoteKeyState = pendingAction == .snooze
                    ? .pending
                    : snooze.disabled ? .off : snooze.latched ? .on : .ready
                let snoozeMeta: String = if pendingAction == .snooze {
                    "Saving…"
                } else if !snooze.meta.isEmpty {
                    snooze.meta
                } else {
                    Self.snoozeBackText(untilMs: snooze.snoozedUntil)
                }

                KeyButton(
                    title: LocalizedStringResource(stringLiteral: snooze.label),
                    systemName: snooze.latched ? "play.fill" : "pause.circle",
                    meta: snoozeMeta,
                    state: snoozeState
                ) {
                    run(
                        .snooze,
                        page: page,
                        action: .toggleSnooze(
                            latched: snooze.latched,
                            previousUntil: snooze.snoozedUntil,
                            wasWaitingSeason: remote.wait?.latched == true ? remote.wait?.seasonNumber : nil,
                            title: seriesTitle
                        )
                    )
                }
                .keyboardShortcut("s", modifiers: [])

                let stop = remote.stop
                let stopState: RemoteKeyState = pendingAction == .stop
                    ? .pending
                    : stop.disabled ? .off : stop.latched ? .on : .ready
                KeyButton(
                    title: LocalizedStringResource(stringLiteral: stop.label),
                    systemName: stop.latched ? "play.fill" : "stop.circle",
                    meta: pendingAction == .stop ? "Saving…" : stop.meta,
                    state: stopState
                ) {
                    if stop.latched {
                        run(
                            .stop,
                            page: page,
                            action: .toggleStop(
                                latched: true,
                                wasWaitingSeason: remote.wait?.latched == true ? remote.wait?.seasonNumber : nil,
                                title: seriesTitle,
                                meta: stop.meta
                            )
                        )
                    } else {
                        confirmingStop = true
                    }
                }
                .keyboardShortcut("q", modifiers: [])
                .confirmationDialog(
                    "Stop watching \(seriesTitle)?",
                    isPresented: $confirmingStop,
                    titleVisibility: .visible
                ) {
                    Button("Stop watching", role: .destructive) {
                        run(
                            .stop,
                            page: page,
                            action: .toggleStop(
                                latched: false,
                                wasWaitingSeason: remote.wait?.latched == true ? remote.wait?.seasonNumber : nil,
                                title: seriesTitle,
                                meta: stop.meta
                            )
                        )
                    }
                    Button("Cancel", role: .cancel) {}
                }
            }
        }
    }

    private func run(
        _ kind: MemberAction,
        page: SeriesPage,
        action: SeriesAction,
        isSuccessHaptic: Bool = false,
        closeOnSuccess: Bool = false
    ) {
        switch action.plan() {
        case let .blocked(message):
            toast?.show(message)
        case let .run(command, message, undo):
            guard pendingAction == nil else { return }
            pendingAction = kind
            Task {
                defer { pendingAction = nil }
                do {
                    _ = try await page.apply(command)
                    if isSuccessHaptic {
                        successTick += 1
                    } else {
                        selectionTick += 1
                    }
                    if closeOnSuccess {
                        onClose?()
                    }
                    if let message {
                        if let undo {
                            toast?.show(message, undoLabel: "Undo") {
                                _ = try? await page.apply(undo)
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

    private static func snoozeBackText(untilMs: Int64?) -> String {
        let target: Date = if let untilMs {
            Date(timeIntervalSince1970: Double(untilMs) / 1000)
        } else {
            Date.now.addingTimeInterval(90 * 86_400)
        }
        return "Back \(WatchDateCalendar.formatMonthDay(target))"
    }

    // MARK: - Signed out

    private var signedOutKeys: some View {
        let groups = RemoteKey.signedOut
        let aired = page?.series?.prompt != nil
        return VStack(spacing: Spacing.s8) {
            if let big = groups.first?.first {
                BigKey(
                    title: big.title,
                    glyph: big.glyph,
                    meta: aired ? nil : "Not aired yet",
                    state: aired ? state(of: big) : .off
                ) {
                    signIn(from: big)
                }
            }
            ForEach(groups.dropFirst(), id: \.self) { group in
                KeyRow {
                    ForEach(group, id: \.self) { key in
                        KeyButton(title: key.title, glyph: key.glyph, state: state(of: key)) {
                            signIn(from: key)
                        }
                    }
                }
            }
            if let wait = page?.series?.wait {
                SectionHead(
                    title: Text(verbatim: "Season \(wait.season)"),
                    glyph: .season13,
                    note: Text("Airing weekly")
                )
                KeyRow {
                    KeyButton(
                        title: LocalizedStringResource(stringLiteral: "Wait to binge"),
                        glyph: .binge13,
                        meta: "\(wait.offer) · sign in to wait",
                        kind: .wide,
                        state: .ready
                    ) {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    }
                }
            }
        }
    }

    private func state(of key: RemoteKey) -> RemoteKeyState {
        model.isSigningIn && pressed == key ? .pending : .ready
    }

    private func signIn(from key: RemoteKey) {
        guard !model.isSigningIn else { return }
        pressed = key
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}
