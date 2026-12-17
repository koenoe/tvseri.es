import Core
import SwiftUI

/// An open card's body, in the server's words: not connected, its steps and
/// Connect (the web's `ServiceIdleBody`); linked, the profile it reads, How
/// far back while the first sync is still to start, the Sync row and
/// Disconnect; signed out by the service, why first, then Connect again.
struct ConnectionCardBody: View {
    let card: ConnectionCard
    /// Its activity or newest entry, and Not this show; nil until read
    let detail: ConnectionDetail?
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
    let onForget: (ConnectionDetail.NotThisShow.Item) -> Void
    /// The review list's fixes and skips
    let review: ConnectionReviewWriter

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// How far back as the member set it; nil: the day first shown
    @State private var pick: SyncScopeChoice?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let reconnect = card.reconnect {
                // The web's `ServiceReconnect`: why, and Connect again,
                // in one block above the connected body
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: reconnect)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                    connect
                }
                .padding(Spacing.s16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(.black.opacity(0.28), in: .rect(cornerRadius: 36))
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
            lead
            options
            // Not this show sits above the account's actions; on a card
            // still to connect, under Connect (the web's idle body)
            if card.disconnect == nil {
                actions
                notThisShow
            } else {
                notThisShow
                reviewList
                actions
            }
        }
        .padding(.horizontal, Spacing.s24)
        .padding(.bottom, Spacing.s24)
        .animation(.snappy(duration: 0.24), value: card.scope == nil)
        .animation(.snappy(duration: 0.24), value: detail?.activity == nil)
        .animation(.snappy(duration: 0.24), value: detail?.latest == nil)
        .animation(.snappy(duration: 0.24), value: detail?.notThisShow == nil)
        .animation(.snappy(duration: 0.24), value: detail?.review?.isEmpty ?? true)
    }

    /// The profile it reads, How far back and the Sync row, between
    /// hairlines (the web's options block); none on a card not linked
    @ViewBuilder
    private var options: some View {
        if card.profile != nil || card.scope != nil || card.sync != nil {
            ConnectionOptionsBlock(live: card.surface == .connected, brand: Color(hex: card.colours.brand, fallback: .white)) {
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
            }
        }
    }

    /// The first sync turns the link's newest entry into the activity, the
    /// one swapped for the other in place
    @ViewBuilder
    private var lead: some View {
        if let activity = detail?.activity {
            ConnectionActivity(activity: activity, hairline: Color(hex: card.colours.brand, fallback: .white).opacity(0.18), now: now)
                .transition(Swap.transition(reduceMotion: reduceMotion))
        } else if let latest = detail?.latest {
            ConnectionLatestRow(latest: latest, now: now)
                .transition(Swap.transition(reduceMotion: reduceMotion))
        }
    }

    /// "To review", under Not this show (the web's order), gone once
    /// nothing is left to fix or tell
    @ViewBuilder
    private var reviewList: some View {
        if let list = detail?.review, !list.isEmpty {
            ConnectionReviewSection(review: list, writer: review)
                .transition(.opacity)
        }
    }

    @ViewBuilder
    private var notThisShow: some View {
        if let list = detail?.notThisShow {
            ConnectionNotThisShow(list: list, now: now, onForget: onForget)
                .transition(.opacity)
        }
    }

    /// Connect, or Connect again: the card's primary action
    @ViewBuilder
    private var connect: some View {
        if let connect = card.connect, card.signIn != nil {
            Button(action: onConnect) { Text(verbatim: connect) }
                .buttonStyle(PrimaryCapsule(size: .sm, fullWidth: false))
                .disabled(!canConnect)
                .needsYouFlashTarget()
        }
    }

    @ViewBuilder
    private var actions: some View {
        HStack(spacing: Spacing.s12) {
            if card.reconnect == nil { connect }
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
                // The web's `ServiceAccountActions`: its close glyph, as Plex's
                Button(role: .destructive, action: onDisconnect) {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .close16, size: 16).accessibilityHidden(true)
                        Text(verbatim: disconnect.label)
                    }
                }
                .buttonStyle(BorderedCapsule(size: .sm))
            }
        }
    }
}
