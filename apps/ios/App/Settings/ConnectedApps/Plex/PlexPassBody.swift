import Core
import SwiftUI

/// The Plex pass's zone and the blocks under it opened, one set of writes:
/// the zone per state (wait: the URL and the steps; on and paused: last
/// watched and the week; broken: what happened, Create a new URL ringing
/// once, the steps dimmed), the blocks the rest (the pause's own while it's
/// on, earlier plays, the options with the URL and a new one, Disconnect).
/// The URL, once read, lives here only: leaving forgets it, nothing stores
/// it.
struct PlexPassBody: View {
    let plex: PlexCard
    let detail: PlexDetail?
    let now: Date
    let writer: PlexWriter
    /// The pass's page, else its zone
    var page = false
    /// Its detail didn't load and none is kept
    var failed = false
    var onRetry: () async -> Void = {}

    private enum Asking: Identifiable {
        case newURL(PlexCard.Confirmed)
        case disconnect(PlexCard.Confirmed)

        var id: String {
            switch self {
            case .newURL: "new-url"
            case .disconnect: "disconnect"
            }
        }

        var words: PlexCard.Confirmed {
            switch self {
            case let .newURL(words), let .disconnect(words): words
            }
        }
    }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.passFlight) private var flight
    @State private var url: String?
    @State private var revealed = false
    @State private var reading = false
    /// The member's change, shown until the answer lands
    @State private var paused: Bool?
    @State private var onlyMe: Bool?
    @State private var asking: Asking?
    @State private var urlOpen = false
    /// Its state just changed: only then does Create a new URL ring
    @State private var isFresh = false

    var body: some View {
        VStack(alignment: .leading, spacing: page ? Spacing.s12 : Spacing.s16) {
            if page {
                connected
            } else {
                zone
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onChange(of: plex.state) { old, state in
            isFresh = true
            // Its row gone, or back: the pass and its page each hold a URL,
            // and the other may have made a new one
            if !showsURL(old) || !showsURL(state) { forgetURL() }
        }
        .animation(change, value: plex.create == nil)
        .animation(change, value: detail?.activity == nil)
        .animation(change, value: listsMarks)
        .animation(change, value: plex.steps.isEmpty)
        .confirmationDialog(
            Text(verbatim: plex.name),
            isPresented: Binding(get: { asking != nil }, set: { if !$0 { asking = nil } }),
            titleVisibility: .visible,
            presenting: asking
        ) { asked in
            Button(role: .destructive) { confirm(asked) } label: { Text(verbatim: asked.words.confirm) }
        } message: { asked in
            Text(verbatim: asked.words.message)
        }
    }

    private var change: Animation? { reduceMotion ? nil : .snappy(duration: 0.24) }

    @ViewBuilder
    private var zone: some View {
        switch plex.state {
        case .on, .paused:
            PassLiveZone(lastWatched: plex.lastWatched, week: plex.week, now: now)
        case .wait:
            // The board's setup: the URL, the steps 12 under it
            VStack(alignment: .leading, spacing: Spacing.s12) {
                urlField
                NumberedSteps(lines: plex.steps)
            }
        case .broken:
            if let actions = plex.actions {
                Text(verbatim: actions.newUrl.message)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.85))
                    .fixedSize(horizontal: false, vertical: true)
                Button { asking = .newURL(actions.newUrl) } label: {
                    // The fix in full, "Create a new URL" (spec §1.1); the
                    // page's row keeps the short "New URL"
                    CapsuleLabel(verbatim: actions.newUrl.confirm, glyph: .refresh18, size: .pass)
                }
                .buttonStyle(PrimaryCapsule(size: .pass, leadingIcon: true, fullWidth: false))
                .flashOnce(when: isFresh, in: Capsule())
            }
            NumberedSteps(lines: plex.steps)
                .opacity(0.5)
        case .none:
            EmptyView()
        }
    }

    @ViewBuilder
    private var urlField: some View {
        if let field = plex.url {
            PlexURLField(
                field: field,
                shown: revealed ? url : nil,
                pending: reading,
                onToggle: { toggle(field) },
                onCopy: { await copy(field) }
            )
        }
    }

    /// Its page's marks, ghosts of them until they're read
    private var activity: ConnectionDetail.Activity? {
        detail == nil ? plex.lastWatched.map { _ in .placeholder(week: plex.week) } : detail?.activity
    }

    private var listsMarks: Bool {
        guard page, let activity else { return false }
        return !PassEarlier.marks(activity, shown: plex.lastWatched, day: flight?.day(PassFace.plex)).isEmpty
    }

    @ViewBuilder
    private var connected: some View {
        if plex.state == .paused, let pause = plex.options?.pause {
            PlexPauseRow(title: pause.paused, line: pause.line, paused: paused ?? true) { self.pause($0, pause) }
                .passBlock(PassFace.plex, 0, rows: true)
                .transition(.opacity)
        }
        if failed, detail == nil, activity != nil {
            PassPageFailed(id: PassFace.plex, part: PassEarlier.title, onRetry: onRetry)
        } else if listsMarks, let activity {
            PassEarlier(id: PassFace.plex, activity: activity, shown: plex.lastWatched, now: now)
                .passGhost(detail == nil)
                .passBlock(PassFace.plex, 1)
                .transition(.opacity)
        }
        let urlIsHere = showsURL(plex.state)
        if plex.options != nil || (urlIsHere && plex.url != nil) {
            PassBlockRows {
                if let options = plex.options {
                    if plex.state != .paused {
                        PlexPauseRow(title: options.pause.title, line: options.pause.line, paused: paused ?? options.pause.on) { pause($0, options.pause) }
                    }
                    PlexWhoRow(who: options.who, onlyMe: onlyMe ?? (options.who.choice == .me)) { only($0, options.who) }
                }
                // Waiting or broken, the URL and the steps are the pass's own
                if urlIsHere, let field = plex.url {
                    PassFoldRow(title: field.words.title, line: plex.actions?.newUrl.message ?? "", open: $urlOpen) {
                        VStack(alignment: .leading, spacing: Spacing.s12) {
                            urlField
                            if let actions = plex.actions {
                                Button { asking = .newURL(actions.newUrl) } label: {
                                    PassCapsuleLabel(words: actions.newUrl.label, glyph: .refresh18)
                                }
                                .buttonStyle(PassCapsule(fill: .tonal))
                                .accessibilityHint(Text(verbatim: actions.newUrl.message))
                            }
                        }
                    }
                }
            }
            .passBlock(PassFace.plex, 2, rows: true)
        }
        if let actions = plex.actions {
            PassDisconnectRow(label: actions.disconnect.label, message: actions.disconnect.message) {
                asking = .disconnect(actions.disconnect)
            }
            .passBlock(PassFace.plex, 3, rows: true)
        }
    }

    // MARK: Writes

    private func confirm(_ asked: Asking) {
        Task {
            switch asked {
            case let .newURL(words):
                guard let made = await writer.create(said: words.toast) else { return }
                // The old URL stops at once; the new one shows where its row
                // still is, and is never read where nothing shows it
                forgetURL()
                if showsURL(made.state), let field = made.url { await read(field) }
            case let .disconnect(words):
                guard await writer.disconnect(said: words.toast) else { return }
                forgetURL()
            }
        }
    }

    /// Where the URL's row is: on the pass while it waits for a first play,
    /// on its page from then on
    private func showsURL(_ state: PlexCard.State) -> Bool {
        page ? state == .on || state == .paused : state == .wait
    }

    private func forgetURL() {
        url = nil
        revealed = false
    }

    private func toggle(_ field: PlexCard.URLField) {
        if revealed {
            revealed = false
        } else if url != nil {
            revealed = true
        } else {
            Task { await read(field) }
        }
    }

    private func read(_ field: PlexCard.URLField) async {
        guard !reading else { return }
        reading = true
        defer { reading = false }
        guard let read = await writer.url(failed: field.words.loadFailed) else { return }
        url = read
        revealed = true
    }

    private func copy(_ field: PlexCard.URLField) async -> Bool {
        if url == nil, let read = await writer.url(failed: field.words.copyFailed) { url = read }
        guard let url else { return false }
        writer.copy(url, words: field.words)
        return true
    }

    private func pause(_ on: Bool, _ words: PlexCard.Options.Pause) {
        paused = on
        Task {
            _ = await writer.pause(on, words: words)
            paused = nil
        }
    }

    private func only(_ me: Bool, _ who: PlexCard.Options.Who) {
        onlyMe = me
        Task {
            _ = await writer.only(me ? who.me.accountId : nil)
            onlyMe = nil
        }
    }
}
