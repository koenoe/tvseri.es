import Core
import SwiftUI

/// The Plex pass's zone and its page (spec §1.7), one set of writes: the
/// zone per state (wait: the URL and the steps; on: last watched and the
/// week; paused: the switch and the last scrobble; broken: what happened,
/// Create a new URL ringing once, the steps dimmed), the page the rest
/// (activity, the URL, the options, a new URL and Disconnect). The URL,
/// once read, lives here only: leaving forgets it, nothing stores it.
struct PlexPassBody: View {
    let plex: PlexCard
    let detail: PlexDetail?
    let now: Date
    let writer: PlexWriter
    /// The pass's page, else its zone
    var page = false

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
    @State private var url: String?
    @State private var revealed = false
    @State private var reading = false
    /// The member's change, shown until the answer lands
    @State private var paused: Bool?
    @State private var onlyMe: Bool?
    @State private var asking: Asking?


    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if page {
                connected
            } else {
                zone
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .animation(.snappy(duration: 0.24), value: plex.create == nil)
        .animation(.snappy(duration: 0.24), value: detail?.activity == nil)
        .animation(.snappy(duration: 0.24), value: plex.steps.isEmpty)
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

    @ViewBuilder
    private var zone: some View {
        switch plex.state {
        case .on:
            PassLiveZone(lastWatched: plex.lastWatched, week: plex.week, now: now)
        case .wait:
            // The board's setup: the URL, the steps 12 under it
            VStack(alignment: .leading, spacing: Spacing.s12) {
                urlField
                NumberedSteps(lines: plex.steps)
            }
        case .paused:
            if let options = plex.options {
                Toggle(isOn: Binding(get: { paused ?? options.pause.on }, set: { pause($0, options.pause) })) {
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        Text(verbatim: options.pause.title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                        Text(verbatim: options.pause.line)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.85))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .tint(.white.opacity(0.5))
            }
            if let last = plex.lastWatched {
                IconLine(.eye16, size: 14, gap: Spacing.s6) {
                    Text(verbatim: [last.heading, last.title, last.at.line(now: now)].joined(separator: " · "))
                        .kitFont(.meta)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.8))
            }
        case .broken:
            if let actions = plex.actions {
                Text(verbatim: actions.newUrl.message)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.85))
                    .fixedSize(horizontal: false, vertical: true)
                Button { asking = .newURL(actions.newUrl) } label: {
                    CapsuleLabel(verbatim: actions.newUrl.label, glyph: .history16, size: .pass)
                }
                .buttonStyle(PrimaryCapsule(size: .pass, leadingIcon: true, fullWidth: false))
                .flashOnce(when: true, in: Capsule())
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

    @ViewBuilder
    private var connected: some View {
        if let activity = detail?.activity {
            PassMarks(activity: activity, now: now)
                .transition(.opacity.combined(with: .move(edge: .top)))
        }
        // Waiting or broken, the URL and the steps are the pass's own
        if plex.state == .on || plex.state == .paused, let field = plex.url {
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: field.words.title.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.top, 10)
                    .padding(.bottom, Spacing.s12)
                    .accessibilityAddTraits(.isHeader)
                PlexURLField(
                    field: field,
                    shown: revealed ? url : nil,
                    pending: reading,
                    onToggle: { toggle(field) },
                    onCopy: { await copy(field) },
                    ground: .white.opacity(0.05)
                )
                .padding(.bottom, Spacing.s12)
                if let actions = plex.actions {
                    HStack(spacing: Spacing.s16) {
                        PassPageRow(title: actions.newUrl.label, line: actions.newUrl.message)
                        Button { asking = .newURL(actions.newUrl) } label: {
                            PassCapsuleLabel(words: actions.newUrl.label, glyph: .history16)
                        }
                        .buttonStyle(PassCapsule(fill: .tonal))
                        .accessibilityHint(Text(verbatim: actions.newUrl.message))
                    }
                    .overlay(alignment: .top) { Color.white.opacity(0.07).frame(height: 1).accessibilityHidden(true) }
                }
            }
            .passGroup()
        }
        if let options = plex.options {
            PlexOptionsBlock(
                options: options,
                showsPause: plex.state != .paused,
                paused: paused ?? options.pause.on,
                onlyMe: onlyMe ?? (options.who.choice == .me),
                onPause: { pause($0, options.pause) },
                onOnlyMe: { only($0, options.who) }
            )
        }
        if let actions = plex.actions {
            PassDisconnectRow(label: actions.disconnect.label, message: actions.disconnect.message) {
                asking = .disconnect(actions.disconnect)
            }
        }
    }

    // MARK: Writes

    private func confirm(_ asked: Asking) {
        Task {
            switch asked {
            case let .newURL(words):
                // The old URL stops at once: the new one shows
                guard await writer.create(said: words.toast), let field = plex.url else { return }
                url = nil
                await read(field)
            case let .disconnect(words):
                guard await writer.disconnect(said: words.toast) else { return }
                url = nil
                revealed = false
            }
        }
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
