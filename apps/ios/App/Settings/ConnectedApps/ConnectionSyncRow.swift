import Core
import SwiftUI

/// The Sync row (the web's `ServiceSyncRow`): when the last sync ran and
/// what it brought, and Sync now — under it, when a manual-sync service may
/// go again. A first sync still to start asks How far back above it.
struct ConnectionSyncRow: View {
    let card: ConnectionCard
    let now: Date
    let actions: ConnectionCardActions

    /// A first sync's How far back, and whether its picker is open: the
    /// page's place, so a fold keeps the member's pick
    @Environment(ConnectedAppsPlace.self) private var place

    /// A sync this press started shows as the button's ring, like a run the
    /// card already draws
    @State private var asking = false

    /// A first sync not yet started asks how far back: the server sends its
    /// quick days and lines with the card, and nothing to ask without them
    private var scope: SinceScope? { card.scope }

    /// A manual-sync service's Sync now waits while its ten minutes aren't up
    private var again: Date? {
        card.againAt.map(Date.init(epochMs:)).flatMap { $0 > now ? $0 : nil }
    }

    private var busy: Bool { asking || card.sync?.syncing == true }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let scope {
                ConnectionScopeRow(
                    card: card,
                    scope: scope,
                    now: now,
                    pick: Binding(
                        get: { place.pick(for: card.id) },
                        set: { place.setPick($0, for: card.id) }
                    )
                )
            }
            ConnectionOptionRow(title: Text(.sync), beside: true) {
                status
            } control: {
                if card.offersSyncNow {
                    syncNow
                }
            }
        }
    }

    /// The last sync's moment, then the line the server words for this run.
    @ViewBuilder private var status: some View {
        if let at = RelativeDate.moment(epochMs: card.lastSyncedAt, now: now, style: .at, zone: .current) {
            Text(verbatim: "\(String(localized: .lastSync)) \(at)")
        }
        if !card.syncLine.text.isEmpty {
            Text(verbatim: card.syncLine.text)
        }
    }

    private var syncNow: some View {
        VStack(alignment: .trailing, spacing: Spacing.s6) {
            Button {
                Task { await sync() }
            } label: {
                HStack(spacing: Spacing.s6) {
                    if busy {
                        // A run going shows as the button's ring: one press is enough
                        ProgressView()
                            .controlSize(.small)
                            .accessibilityLabel(Text(.syncing))
                    } else {
                        GlyphIcon(glyph: .refresh18, fitting: CGSize(width: 14, height: 14))
                    }
                    Text(.syncNow)
                }
            }
            .buttonStyle(.borderedCapsule(.sm))
            .disabled(busy || again != nil)
            if let again {
                // When it can go again sits under the button it explains
                Text(verbatim: "\(String(localized: .again)) \(RelativeDate.moment(again, now: now, style: .at, zone: .current))")
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }

    /// The chosen How far back is the request's `since`. A manual-sync
    /// service's Sync now goes through the sign-in again (its session is
    /// read anew each time), from the whole history once its first sync is
    /// done; any other service's is a write of its own.
    private func sync() async {
        let chosen = scope == nil ? nil : place.pick(for: card.id).scope ?? defaultScope
        if card.manualSync {
            actions.connect(chosen ?? .everything)
        } else {
            asking = true
            await actions.sync(chosen)
            asking = false
        }
    }

    private var defaultScope: ConnectionScope? {
        scope.map {
            .since(SyncScope.defaultSince(scope: $0, now: now, resumeFrom: card.resumeFrom.map(Date.init(epochMs:)), zone: .current))
        }
    }
}
