import Core
import SwiftUI

/// A card's zone, as `PassZoneKind` picks it. The issuing bar and the head
/// alone each leave the pass at 122 (spec §1.1).
struct PassZone: View {
    let card: ConnectionCard
    let kind: PassZoneKind
    let now: Date
    @Binding var pick: SyncScopeChoice?
    let onSyncNow: () -> Void

    var body: some View {
        switch kind {
        case .issuing:
            // 8 + 3 + 16 under the 96 head, less the 1 the bar's own line
            // box rounds up to: 122
            PassBar().padding(.top, 1).padding(.bottom, -2)
        case .headOnly:
            Color.clear.frame(height: 2)
        case .scope:
            if let scope = card.scope {
                PassScopeZone(scope: scope, pick: $pick, now: now, syncNow: card.syncNow, onSyncNow: onSyncNow)
            }
        case .syncing:
            if let sync = card.sync {
                PassSyncZone(sync: sync, broughtIn: card.broughtIn)
            }
        case .live:
            PassLiveZone(lastWatched: card.lastWatched, week: card.week, now: now)
        case .signedOut:
            // Why, where it can't reconnect here how it does, then the last
            // watched 16 below
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    if let reconnect = card.reconnect {
                        Text(verbatim: reconnect)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.85))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    if card.signIn == nil, let note = card.note {
                        Text(verbatim: note)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.8))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                if let last = card.lastWatched {
                    PassLastLine(last: last, now: now)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
