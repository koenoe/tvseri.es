import Core
import SwiftUI

/// What a pass holds under its head, in the stack and opened: the service's
/// zone by its state, or Plex's own
struct ConnectionZone: View {
    let id: PassFace.ID
    let content: ConnectionsContent
    let data: SettingsData
    let writer: ConnectionWriter
    /// The one whose sign-in just linked
    let linked: String?
    let now: Date
    let onConnect: (ConnectionCard) -> Void

    var body: some View {
        if id == PassFace.plex, let plex = content.plex {
            PlexPassBody(plex: plex, detail: data.plexDetail, now: now, writer: writer.plex())
        } else if let card = content.cards.first(where: { $0.id == id }) {
            PassZone(
                card: card,
                kind: PassZoneKind(card: card, linking: card.id == linked),
                now: now,
                pick: data.scopePick(card.id),
                isStarting: data.syncing.contains(card.id),
                // A first sync always says from when: without a day the
                // server reads the whole history
                onSyncNow: { writer.syncNow(card, scope: card.scope.map { SyncScope.shown(data.scopePicks[card.id], scope: $0, now: now) }) },
                onConnect: { onConnect(card) }
            )
        }
    }
}

extension SettingsData {
    /// A service's How far back, the same on its pass and its page
    func scopePick(_ id: String) -> Binding<SyncScopeChoice?> {
        Binding { self.scopePicks[id] } set: { self.scopePicks[id] = $0 }
    }

    /// A service's head as it stands here, on its pass and its page
    func face(_ card: ConnectionCard, now: Date, linked: String?, opened: Bool = false) -> PassFace {
        PassFace(card: card, now: now, linking: card.id == linked, starting: syncing.contains(card.id), reviewLeft: reviewLeft[card.id], opened: opened)
    }
}

extension ConnectionCard {
    /// Sync now in the bar, waiting or running included: one press is
    /// enough. A first sync still to start has its own on the pass
    @MainActor
    func barSync(_ data: SettingsData, _ writer: ConnectionWriter) -> PassBarSync? {
        guard scope == nil else { return nil }
        return syncNow.map { label in
            PassBarSync(id: id, label: label, isRunning: data.syncing.contains(id) || sync?.running != nil) {
                writer.syncNow(self, scope: nil)
            }
        }
    }
}
