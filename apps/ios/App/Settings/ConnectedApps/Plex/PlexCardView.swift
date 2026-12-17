import Core
import SwiftUI

/// Plex's card (the web's `PlexPanel`), under Media server: the shared
/// header (its mark generated from the web's `PlexLogo`), then while open
/// the setup steps and Create, or the URL, the waiting steps, the options
/// and the account's actions, the live activity folding in over the URL
/// once a play arrived. Its look and words are the server's.
struct PlexCardView: View {
    let plex: PlexCard
    let detail: PlexDetail?
    let isOpen: Bool
    let now: Date
    let writer: PlexWriter
    let onToggle: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ConnectionCardHeader(head: ConnectionHead(plex: plex), isOpen: isOpen, now: now, onToggle: onToggle)
            if isOpen {
                PlexCardBody(plex: plex, detail: detail, now: now, writer: writer)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .background { ConnectionCardSurface(colours: plex.colours, surface: plex.surface, tint: .plex) }
        .clipShape(.rect(cornerRadius: ConnectionCardSurface.radius))
        .recordsSnapshotFrame("connection-plex")
    }
}

/// The open card's body. The URL, once read, lives here only: folding the
/// card forgets it.
private struct PlexCardBody: View {
    let plex: PlexCard
    let detail: PlexDetail?
    let now: Date
    let writer: PlexWriter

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
    @State private var creating = false
    /// The member's change, shown until the answer lands
    @State private var paused: Bool?
    @State private var onlyMe: Bool?
    @State private var asking: Asking?

    private var brand: Color { Color(hex: plex.colours.brand, fallback: .white) }
    private var live: Bool { plex.surface == .connected }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let create = plex.create {
                NumberedSteps(lines: plex.steps)
                Button { createURL(create) } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .link16, size: 16)
                            .accessibilityHidden(true)
                        Text(verbatim: create.label)
                    }
                }
                .buttonStyle(PrimaryCapsule(size: .sm, leadingIcon: true, fullWidth: false))
                .disabled(creating)
            } else {
                connected
            }
        }
        .padding(.horizontal, Spacing.s24)
        .padding(.bottom, Spacing.s24)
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
    private var connected: some View {
        if let activity = detail?.activity {
            ConnectionActivity(activity: activity, hairline: brand.opacity(0.18), now: now)
                .transition(.opacity.combined(with: .move(edge: .top)))
        }
        if let field = plex.url {
            PlexURLField(
                field: field,
                live: live,
                brand: brand,
                shown: revealed ? url : nil,
                pending: reading,
                onToggle: { toggle(field) },
                onCopy: { await copy(field) }
            )
        }
        if !plex.steps.isEmpty {
            NumberedSteps(lines: plex.steps)
                .transition(.opacity.combined(with: .move(edge: .top)))
        }
        if let options = plex.options {
            PlexOptionsBlock(
                options: options,
                live: live,
                brand: brand,
                paused: paused ?? options.pause.on,
                onlyMe: onlyMe ?? (options.who.choice == .me),
                onPause: { pause($0, options.pause) },
                onOnlyMe: { only($0, options.who) }
            )
        }
        if let actions = plex.actions {
            HStack(spacing: Spacing.s12) {
                Button { asking = .newURL(actions.newUrl) } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .history16, size: 16).accessibilityHidden(true)
                        Text(verbatim: actions.newUrl.label)
                    }
                }
                .buttonStyle(BorderedCapsule(size: .sm))
                Button(role: .destructive) { asking = .disconnect(actions.disconnect) } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .close16, size: 16).accessibilityHidden(true)
                        Text(verbatim: actions.disconnect.label)
                    }
                }
                .buttonStyle(BorderedCapsule(size: .sm))
            }
        }
    }

    // MARK: Writes

    private func createURL(_ create: PlexCard.Create) {
        creating = true
        Task {
            _ = await writer.create(said: create.toast)
            creating = false
        }
    }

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
