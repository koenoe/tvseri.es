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

    /// First syncs that landed while the card showed: it rings once for each
    @State private var landed = 0

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.connectionCardBody)
        #endif
        VStack(alignment: .leading, spacing: 0) {
            ConnectionCardHeader(head: ConnectionHead(card: card), isOpen: isOpen, now: now, onToggle: onToggle)
            // The web's `AppBody`: it folds open and shut as the calendar's
            // No date yet does
            FoldAway(shown: isOpen) {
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
            }
        }
        .background { ConnectionCardSurface(colours: card.colours, surface: card.surface) }
        .clipShape(.rect(cornerRadius: ConnectionCardSurface.radius))
        // The whole history just landed: the card rings once (the web's
        // `useFirstSyncLanded`), never on arrival or a later sync
        .overlay {
            if landed > 0 {
                FlashRing(shape: RoundedRectangle(cornerRadius: ConnectionCardSurface.radius), grow: 1.02)
                    .id(landed)
            }
        }
        .onChange(of: FirstSync(card)) { was, now in
            if FirstSync.landed(was, now) { landed += 1 }
        }
        .recordsSnapshotFrame("connection-\(card.id)")
    }
}

/// What tells a first sync landing: linked, and its first sync time
private struct FirstSync: Equatable {
    let linked: Bool
    let lastSyncedAt: Double?

    init(_ card: ConnectionCard) {
        linked = card.disconnect != nil
        lastSyncedAt = card.sync?.last?.at
    }

    static func landed(_ was: FirstSync, _ now: FirstSync) -> Bool {
        was.linked && now.linked && was.lastSyncedAt == nil && now.lastSyncedAt != nil
    }
}
