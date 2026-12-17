import Core
import SwiftUI

/// An open card's body, in the server's words: not connected, its steps and
/// Connect (the web's `ServiceIdleBody`); linked, the profile it reads, How
/// far back while the first sync is still to start, the Sync row and
/// Disconnect; signed out by the service, why first, then Connect again.
struct ConnectionCardBody: View {
    let card: ConnectionCard
    let now: Date
    /// How it works' button, beside Connect while there are steps to follow
    let howItWorks: String?
    let canConnect: Bool
    /// A Sync now on its way to the server
    let syncing: Bool
    let onConnect: () -> Void
    let onSyncNow: (SyncScopeChoice?) -> Void
    let onHowItWorks: () -> Void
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
                NumberedSteps(lines: card.steps)
            }
            if let note = card.note {
                Text(verbatim: note)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let profile = card.profile {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(verbatim: profile.title)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white)
                    Text(verbatim: profile.line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
            if let scope = card.scope {
                ConnectionScopeRow(scope: scope, pick: $pick, now: now)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
            if let sync = card.sync {
                ConnectionSyncRow(row: sync, now: now, syncNow: card.syncNow, pending: syncing) {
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

    @ViewBuilder
    private var actions: some View {
        HStack(spacing: Spacing.s12) {
            if let connect = card.connect, card.signIn != nil {
                Button(action: onConnect) { Text(verbatim: connect) }
                    .buttonStyle(PrimaryCapsule(size: .sm, fullWidth: false))
                    .disabled(!canConnect)
            }
            if let howItWorks, !card.steps.isEmpty {
                Button(action: onHowItWorks) {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .info14, size: 14)
                            .accessibilityHidden(true)
                        Text(verbatim: howItWorks)
                    }
                }
                .buttonStyle(BorderedCapsule(size: .sm))
            }
            if let disconnect = card.disconnect {
                Button(role: .destructive, action: onDisconnect) { Text(verbatim: disconnect.label) }
                    .buttonStyle(BorderedCapsule(size: .sm, leadingIcon: false))
            }
        }
    }
}
