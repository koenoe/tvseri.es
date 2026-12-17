import Core
import SwiftUI

/// A service's card (the web's `ServicePanel`): its header always, its body
/// while open. Colour means live (`ConnectionCardSurface`).
struct ConnectionCardView: View {
    let card: ConnectionCard
    let detail: ConnectionDetail?
    let isOpen: Bool
    let now: Date
    let howItWorks: String?
    let canConnect: Bool
    let syncing: Bool
    let onToggle: () -> Void
    let onConnect: () -> Void
    let onSyncNow: (SyncScopeChoice?) -> Void
    let onHowItWorks: () -> Void
    let onDisconnect: () -> Void
    let onForget: (ConnectionDetail.NotThisShow.Item) -> Void
    let review: ConnectionReviewWriter

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ConnectionCardHeader(head: ConnectionHead(card: card), isOpen: isOpen, now: now, onToggle: onToggle)
            if isOpen {
                ConnectionCardBody(
                    card: card,
                    detail: detail,
                    now: now,
                    howItWorks: howItWorks,
                    canConnect: canConnect,
                    syncing: syncing,
                    onConnect: onConnect,
                    onSyncNow: onSyncNow,
                    onHowItWorks: onHowItWorks,
                    onDisconnect: onDisconnect,
                    onForget: onForget,
                    review: review
                )
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .background { ConnectionCardSurface(colours: card.colours, surface: card.surface) }
        .clipShape(.rect(cornerRadius: ConnectionCardSurface.radius))
        .recordsSnapshotFrame("connection-\(card.id)")
    }
}
