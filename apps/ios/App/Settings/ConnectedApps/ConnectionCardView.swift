import Core
import SwiftUI

/// A service's card (the web's `ServicePanel`): its header always, its body
/// while open. Colour means live (`ConnectionCardSurface`).
struct ConnectionCardView: View {
    let card: ConnectionCard
    let isOpen: Bool
    let now: Date
    let disconnect: String
    let canConnect: Bool
    let syncing: Bool
    let onToggle: () -> Void
    let onConnect: () -> Void
    let onSyncNow: (SyncScopeChoice?) -> Void
    let onDisconnect: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ConnectionCardHeader(card: card, isOpen: isOpen, now: now, onToggle: onToggle)
            if isOpen {
                ConnectionCardBody(
                    card: card,
                    now: now,
                    disconnect: disconnect,
                    canConnect: canConnect,
                    syncing: syncing,
                    onConnect: onConnect,
                    onSyncNow: onSyncNow,
                    onDisconnect: onDisconnect
                )
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .background { ConnectionCardSurface(colours: card.colours, connected: card.isLinked) }
        .clipShape(.rect(cornerRadius: ConnectionCardSurface.radius))
        .recordsSnapshotFrame("connection-\(card.id)")
    }
}
