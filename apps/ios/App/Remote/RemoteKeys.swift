import Core
import SwiftUI

/// The Remote's keys:
/// - Signed out: Watched next episode, Edit watch history, Add to favourites
///   and Add to watchlist, and Wait to binge where a season can wait, each
///   asking to sign in. Snooze and Stop watching need something watched.
/// - Signed in: live keys from `page.me.remote` — BigKey with Next up still &
///   title, Edit watch history, Favourites & Watchlist toggles, optional
///   Season `Wait to binge`, and `This series` Snooze + Stopped watching.
struct RemoteKeys: View {
    /// For the title while the page loads.
    let series: Series
    let page: SeriesPage
    let toast: ToastCenter
    /// Edit watch history: the host closes the Remote before it presents
    /// Watch history (DESIGN.md).
    let onOpenHistory: () -> Void
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.signInActions) private var signInActions
    @Environment(\.remoteDensity) private var density
    @Environment(\.seriesHasAiredHint) private var hasAiredHint
    @State private var pendingAction: MemberAction?
    @State private var pendingStop: StopWatchingRequest?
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
        Group {
            if model.phase == .signedIn {
                Group {
                    if let me = page.me {
                        memberKeys(me)
                    } else if page.meFailed {
                        stillKeys(
                            BigKey(title: Text(verbatim: "Your progress didn’t load"), glyph: .eye20, meta: "Tap to try again") {
                                Task { await page.retryMe() }
                            },
                            meta: "Your progress didn’t load",
                            ghosted: false
                        )
                    } else {
                        stillKeys(
                            BigKey(title: Text(verbatim: "Checking…"), glyph: .eye20, state: .pending) {},
                            meta: "Checking…",
                            ghosted: true
                        )
                    }
                }
                .sensoryFeedback(.success, trigger: successTick)
                .sensoryFeedback(.selection, trigger: selectionTick)
            } else {
                signedOutKeys
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(.remoteTitle(series.title)))
    }

    /// Without the viewer's state: Edit watch history ready (it needs none),
    /// and the keys that show state as flat ghosts in their own boxes while
    /// it's read, off once that failed; never stateless keys.
    private func stillKeys(_ big: BigKey, meta: String, ghosted: Bool) -> some View {
        let key = RoundedRectangle(cornerRadius: density.keyRadius)
        return VStack(spacing: Spacing.s8) {
            big.recordsSnapshotFrame("fitted-first")

            KeyRow {
                historyKey
                KeyButton(title: Text(.addToFavourites), mark: .glyph(.heart20), state: .off) {}
                    .ghostFace(key, active: ghosted, fill: .rkLine)
                KeyButton(title: Text(.addToWatchlist), mark: .glyph(.bookmark20), state: .off) {}
                    .ghostFace(key, active: ghosted, fill: .rkLine)
            }

            // The public series and the member's Remote name the same airing season.
            if let wait = (page.series ?? series).wait {
                waitSection(
                    season: wait.season,
                    key: KeyButton(
                        title: Text(verbatim: "Wait to binge"),
                        mark: .glyph(.binge13),
                        meta: wait.offer,
                        kind: .wide,
                        state: .off
                    ) {}
                    .ghostFace(key, active: ghosted, fill: .rkLine)
                )
            }

            thisSeriesHead

            KeyRow {
                KeyButton(title: Text(verbatim: "Snooze"), mark: .symbol("pause.circle"), meta: meta, state: .off) {}
                    .ghostFace(key, active: ghosted, fill: .rkLine)
                KeyButton(title: Text(verbatim: "Stop watching"), mark: .symbol("stop.circle"), meta: meta, state: .off) {}
                    .ghostFace(key, active: ghosted, fill: .rkLine)
            }
            .recordsSnapshotFrame("fitted-last")
        }
    }

    private var historyKey: some View {
        KeyButton(title: Text(.editWatchHistory), mark: .glyph(.history20), action: onOpenHistory)
    }

    private var thisSeriesHead: some View {
        SectionHead(title: Text(verbatim: "This series"), mark: .symbol("stop.circle"))
    }

    /// Wait to binge, a key alone under its season's head.
    @ViewBuilder private func waitSection(season: Int, key: some View) -> some View {
        SectionHead(title: Text(verbatim: "Season \(season)"), mark: .glyph(.season13), note: Text(verbatim: "Airing weekly"))
        KeyRow { key }
    }

    // MARK: - Signed in

    private func memberKeys(_ me: SeriesMe) -> some View {
        let remote = me.remote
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
                title: Text(verbatim: pendingAction == .next ? markingTitle : remote.next.label),
                glyph: .eye20,
                meta: remote.next.meta.isEmpty ? nil : remote.next.meta,
                estimate: remote.next.estimate,
                still: remote.next.still ?? "",
                state: nextState
            ) {
                run(.next, .markNext)
            }
            .keyboardShortcut("n", modifiers: [])
            .recordsSnapshotFrame("fitted-first")

            KeyRow {
                historyKey
                    .keyboardShortcut("e", modifiers: [])

                KeyButton(
                    title: Text(verbatim: me.lists.favourite ? "Remove from favourites" : "Add to favourites"),
                    mark: .glyph(me.lists.favourite ? .heartFilled24 : .heart20),
                    state: favState,
                    isToggle: true
                ) {
                    run(.favourite, .toggleFavourite(currentlyOn: me.lists.favourite))
                }
                .keyboardShortcut("f", modifiers: [])

                KeyButton(
                    title: Text(verbatim: me.lists.watchlist ? "Remove from watchlist" : "Add to watchlist"),
                    mark: .glyph(me.lists.watchlist ? .bookmarkFilled24 : .bookmark20),
                    state: watchState,
                    isToggle: true
                ) {
                    run(.watchlist, .toggleWatchlist(
                        currentlyOn: me.lists.watchlist,
                        started: me.started,
                        allWatched: me.allWatched
                    ))
                }
                .keyboardShortcut("w", modifiers: [])
            }

            if let wait = remote.wait {
                let waitState: RemoteKeyState = pendingAction == .wait
                    ? .pending
                    : wait.disabled ? .off : wait.latched ? .on : .ready
                waitSection(
                    season: wait.seasonNumber,
                    key: KeyButton(
                        title: Text(verbatim: wait.label),
                        mark: .glyph(.binge13),
                        meta: pendingAction == .wait ? "Saving…" : wait.meta,
                        kind: .wide,
                        state: waitState,
                        isToggle: true
                    ) {
                        run(.wait, .toggleWaitToBinge(wait: wait))
                    }
                    .keyboardShortcut("b", modifiers: [])
                )
            }

            thisSeriesHead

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
                    title: Text(verbatim: snooze.label),
                    mark: .symbol(snooze.latched ? "play.fill" : "pause.circle"),
                    meta: snoozeMeta,
                    state: snoozeState
                ) {
                    run(.snooze, .toggleSnooze(latched: snooze.latched))
                }
                .keyboardShortcut("s", modifiers: [])

                let stop = remote.stop
                let stopState: RemoteKeyState = pendingAction == .stop
                    ? .pending
                    : stop.disabled ? .off : stop.latched ? .on : .ready
                KeyButton(
                    title: Text(verbatim: stop.label),
                    mark: .symbol(stop.latched ? "play.fill" : "stop.circle"),
                    meta: pendingAction == .stop ? "Saving…" : stop.meta,
                    state: stopState
                ) {
                    if stop.latched {
                        run(.stop, .toggleStop(latched: true))
                    } else {
                        pendingStop = .series(page.id, title: page.series?.title ?? "")
                    }
                }
                .keyboardShortcut("q", modifiers: [])
                .stopWatchingConfirmation($pendingStop) { _ in
                    run(.stop, .toggleStop(latched: false))
                }
            }
            .recordsSnapshotFrame("fitted-last")
        }
    }

    private func run(_ kind: MemberAction, _ action: SeriesAction) {
        switch action.plan() {
        case let .blocked(message):
            toast.show(message)
        case let .run(plan):
            guard pendingAction == nil else { return }
            pendingAction = kind
            Task {
                defer { pendingAction = nil }
                guard await page.press(plan, toast: toast) else { return }
                // The next episode marked is the Remote's job done.
                if kind == .next {
                    successTick += 1
                    onClose()
                } else {
                    selectionTick += 1
                }
            }
        case .nothing:
            break
        }
    }

    private static func snoozeBackText(untilMs: Int64?) -> String {
        let target: Date = if let untilMs {
            Date(timeIntervalSince1970: Double(untilMs) / 1000)
        } else {
            Date.now.addingTimeInterval(90 * 86_400)
        }
        return "Back \(RelativeDate.monthDay(target))"
    }

    // MARK: - Signed out

    private var signedOutKeys: some View {
        let aired = Series.hasAired(page.series, me: page.me, hint: hasAiredHint)
        return VStack(spacing: Spacing.s8) {
            BigKey(
                title: Text(.watchedNextEpisode),
                glyph: .eye20,
                meta: aired ? nil : "Not aired yet",
                state: aired ? .ready : .off,
                action: signIn
            )
            KeyRow {
                KeyButton(title: Text(.editWatchHistory), mark: .glyph(.history20), action: signIn)
                KeyButton(title: Text(.addToFavourites), mark: .glyph(.heart20), action: signIn)
                KeyButton(title: Text(.addToWatchlist), mark: .glyph(.bookmark20), action: signIn)
            }
            if let wait = (page.series ?? series).wait {
                waitSection(
                    season: wait.season,
                    key: KeyButton(
                        title: Text(verbatim: "Wait to binge"),
                        mark: .glyph(.binge13),
                        meta: "\(wait.offer) · sign in to wait",
                        kind: .wide,
                        action: signIn
                    )
                )
            }
        }
    }

    /// Nothing while a sign-in is already out.
    private func signIn() {
        guard !model.isSigningIn else { return }
        signInActions.ask()
    }
}
