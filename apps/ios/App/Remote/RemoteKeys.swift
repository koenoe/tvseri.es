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

    private enum MemberAction: Hashable {
        case next
        case favourite
        case watchlist
        case wait
        case snooze
        case stop
    }

    var body: some View {
        if model.phase == .signedIn, let page, let me = page.me {
            memberKeys(page: page, me: me)
        } else {
            signedOutKeys
        }
    }

    // MARK: - Signed in

    private func memberKeys(page: SeriesPage, me: SeriesMe) -> some View {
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

        return VStack(spacing: Spacing.s8) {
            BigKey(
                title: LocalizedStringResource(stringLiteral: pendingAction == .next ? "Marking…" : remote.next.label),
                glyph: .eye20,
                meta: remote.next.meta.isEmpty ? nil : remote.next.meta,
                still: remote.next.still ?? "",
                state: nextState
            ) {
                run(.next) {
                    let markedRef = remote.next.episode
                    _ = try await page.apply(.markNext)
                    if let markedRef {
                        let code = String(format: "S%02dE%02d", markedRef.seasonNumber, markedRef.episodeNumber)
                        toast?.show("Marked \(code) watched", undoLabel: "Undo") {
                            _ = try? await page.apply(.unmarkEpisodes([markedRef]))
                        }
                    } else {
                        toast?.show("Marked next episode watched")
                    }
                }
            }

            KeyRow {
                KeyButton(
                    title: .editWatchHistory,
                    glyph: .history20,
                    state: .ready
                ) {
                    // DESIGN.md: Edit watch history closes Remote first.
                    onClose?()
                    onOpenHistory?()
                }

                KeyButton(
                    title: LocalizedStringResource(
                        stringLiteral: me.lists.favourite ? "Remove from favourites" : "Add to favourites"
                    ),
                    glyph: me.lists.favourite ? .heartFilled24 : .heart20,
                    state: favState,
                    isToggle: true
                ) {
                    let next = !me.lists.favourite
                    run(.favourite) {
                        _ = try await page.apply(.setInList(list: .favorites, value: next))
                        toast?.show(
                            next ? "Added to favourites" : "Removed from favourites",
                            undoLabel: "Undo"
                        ) {
                            _ = try? await page.apply(.setInList(list: .favorites, value: !next))
                        }
                    }
                }

                KeyButton(
                    title: LocalizedStringResource(
                        stringLiteral: me.lists.watchlist ? "Remove from watchlist" : "Add to watchlist"
                    ),
                    glyph: me.lists.watchlist ? .bookmarkFilled24 : .bookmark20,
                    state: watchState,
                    isToggle: true
                ) {
                    if me.started && !me.lists.watchlist {
                        toast?.show("Already watching — watchlist is for series you haven't started")
                        return
                    }
                    let next = !me.lists.watchlist
                    run(.watchlist) {
                        _ = try await page.apply(.setInList(list: .watchlist, value: next))
                        toast?.show(
                            next ? "Added to watchlist" : "Removed from watchlist",
                            undoLabel: "Undo"
                        ) {
                            _ = try? await page.apply(.setInList(list: .watchlist, value: !next))
                        }
                    }
                }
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
                        let nextPatch: SeriesMarkCommand.PrefsPatch = wait.latched
                            ? .init(waitSeason: .null)
                            : .init(waitSeason: .some(.init(season: wait.seasonNumber, finaleDate: wait.finaleDate)))
                        run(.wait) {
                            _ = try await page.apply(.prefs(nextPatch))
                            toast?.show(wait.latched ? "No longer waiting to binge" : "Waiting to binge Season \(wait.seasonNumber)")
                        }
                    }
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
                    let nextPaused = snooze.latched ? "keep" : "snooze"
                    let untilMs: SeriesMarkCommand.Nullable<Int64> = snooze.latched
                        ? .null
                        : .some(Int64((Date.now.timeIntervalSince1970 + 90 * 86_400) * 1000))
                    run(.snooze) {
                        _ = try await page.apply(.prefs(.init(paused: .some(nextPaused), snoozedUntil: untilMs)))
                        toast?.show(snooze.latched ? "Back to watching" : "Snoozed for 3 months")
                    }
                }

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
                    let nextPaused = stop.latched ? "keep" : "stop"
                    run(.stop) {
                        _ = try await page.apply(.prefs(.init(paused: .some(nextPaused))))
                        toast?.show(stop.latched ? "Back to watching" : "Marked as stopped watching")
                    }
                }
            }
        }
    }

    private func run(_ action: MemberAction, work: @escaping () async throws -> Void) {
        guard pendingAction == nil else { return }
        pendingAction = action
        Task {
            defer { pendingAction = nil }
            do {
                try await work()
            } catch {
                toast?.show("Couldn't save — try again")
            }
        }
    }

    private static func snoozeBackText(untilMs: Int64?) -> String {
        let target: Date = if let untilMs {
            Date(timeIntervalSince1970: Double(untilMs) / 1000)
        } else {
            Date.now.addingTimeInterval(90 * 86_400)
        }
        return "Back \(target.formatted(.dateTime.month(.abbreviated).day()))"
    }

    // MARK: - Signed out

    private var signedOutKeys: some View {
        let groups = RemoteKey.signedOut
        return VStack(spacing: Spacing.s8) {
            if let big = groups.first?.first {
                BigKey(title: big.title, glyph: big.glyph, state: state(of: big)) {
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
