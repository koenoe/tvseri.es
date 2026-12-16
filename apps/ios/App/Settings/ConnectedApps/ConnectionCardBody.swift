import Core
import SwiftUI

/// An open card's body, in the server's words: not connected, its steps and
/// Connect (the web's `ServiceIdleBody`); linked, the profile it reads, How
/// far back while the first sync is still to start, the Sync row and
/// Disconnect; signed out by the service, why first, then Connect again.
struct ConnectionCardBody: View {
    let card: ConnectionCard
    let now: Date
    let disconnect: String
    let canConnect: Bool
    /// A Sync now on its way to the server
    let syncing: Bool
    let onConnect: () -> Void
    let onSyncNow: (SyncScopeChoice?) -> Void
    let onDisconnect: () -> Void

    /// How far back as the member set it; nil: the day first shown
    @State private var pick: SyncScopeChoice?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let reconnect = card.reconnect {
                Text(verbatim: reconnect)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            if !card.steps.isEmpty {
                steps
            }
            if let note = card.note {
                Text(verbatim: note)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let profile = card.profile {
                LabeledContent {
                    Text(verbatim: profile.name)
                        .foregroundStyle(.white)
                } label: {
                    Text(verbatim: profile.title)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .kitFont(.bodySm)
            }
            if let scope = card.scope {
                ConnectionScopeRow(scope: scope, pick: $pick, now: now)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
            if let sync = card.sync {
                ConnectionSyncRow(row: sync, syncNow: card.syncNow, pending: syncing) {
                    // Only a first sync still to start asks how far back
                    guard let scope = card.scope else { return onSyncNow(nil) }
                    onSyncNow(pick ?? .since(SyncScope.defaultSince(scope, now: .now)))
                }
            }
            actions
        }
        .padding(.horizontal, Spacing.s24)
        .padding(.bottom, Spacing.s24)
        .animation(.snappy(duration: 0.24), value: card.scope == nil)
    }

    private var steps: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            ForEach(Array(card.steps.enumerated()), id: \.offset) { index, step in
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                    Text(verbatim: "\(index + 1)")
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .frame(width: 24, height: 24)
                        .background(.white.opacity(0.1), in: .circle)
                        .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 7 }
                    Text(verbatim: step)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    @ViewBuilder
    private var actions: some View {
        HStack(spacing: Spacing.s12) {
            if let connect = card.connect, card.signIn != nil {
                Button(action: onConnect) { Text(verbatim: connect) }
                    .buttonStyle(PrimaryCapsule(size: .sm, fullWidth: false))
                    .disabled(!canConnect)
            }
            if card.isLinked {
                Button(role: .destructive, action: onDisconnect) { Text(verbatim: disconnect) }
                    .buttonStyle(BorderedCapsule(size: .sm, leadingIcon: false))
            }
        }
    }
}
