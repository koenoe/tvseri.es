import Core
import SwiftUI

/// A card's zone, as `PassZoneKind` picks it. The issuing bar and the head
/// alone each leave the pass at 122 (spec §1.1).
struct PassZone: View {
    let card: ConnectionCard
    let kind: PassZoneKind
    let now: Date
    @Binding var pick: SyncScopeChoice?
    /// Sync now is on its way
    var isStarting = false
    let onSyncNow: () -> Void
    let onConnect: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The pass just came to this face: only then does Sync now ring (the
    /// web's `useFreshZone`), never as a pass loads or opens
    @State private var isFresh = false

    var body: some View {
        // One container, whose state outlives the face in it
        VStack(alignment: .leading, spacing: 0) { zone.transition(.passZone(reduceMotion: reduceMotion)) }
            .onChange(of: kind) { isFresh = true }
    }

    @ViewBuilder
    private var zone: some View {
        switch kind {
        case .issuing:
            // 8 + 3 + 16 under the 96 head, less the 1 the bar's own line
            // box rounds up to: 122
            PassBar().padding(.top, 1).padding(.bottom, -2)
        case .headOnly:
            Color.clear.frame(height: 2)
        case .scope:
            if let scope = card.scope {
                PassScopeZone(scope: scope, pick: $pick, now: now, syncNow: card.syncNow, isStarting: isStarting, isFresh: isFresh, onSyncNow: onSyncNow)
            }
        case .syncing:
            if let sync = card.sync {
                PassSyncZone(sync: sync, broughtIn: card.broughtIn)
            }
        case .live:
            PassLiveZone(lastWatched: card.lastWatched, week: card.week, now: now)
        case .signedOut:
            // Why, then the way back: opened, Connect again 14 below (in the
            // stack the head has it); where it can't reconnect here, how it
            // does. The last watched 16 below
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: 0) {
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
                            .padding(.top, card.reconnect == nil ? 0 : Spacing.s8)
                    }
                    if card.reconnect != nil, card.signIn != nil, let connect = card.connect {
                        PassOpenedOnly {
                            Button(action: onConnect) {
                                CapsuleLabel(verbatim: connect, glyph: .refresh18, size: .pass)
                            }
                            .buttonStyle(PrimaryCapsule(size: .pass, leadingIcon: true, fullWidth: false))
                            .padding(.top, 14)
                        }
                    }
                }
                if let last = card.lastWatched {
                    PassLastLine(last: last, now: now)
                        .modifier(PassMovesDown())
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
