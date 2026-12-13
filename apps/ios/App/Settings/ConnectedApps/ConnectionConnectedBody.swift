import Core
import SwiftUI

/// A connected card's body (the web's `ServiceConnectedBody`): what to do
/// when the service signed the session out, the newest entry in the
/// profile's history, the options — the profile, How far back on a first
/// sync, Sync — and Disconnect. The app has no review list of its own: the
/// Sync line counts what's open, and the list is the website's.
struct ConnectionConnectedBody: View {
    let card: ConnectionCard
    let now: Date
    let actions: ConnectionCardActions

    @State private var askingDisconnect = false

    /// The hairline under rows on the connected panel: the brand's own on a
    /// live card, white/7 otherwise.
    private var hairline: Color {
        card.isLive ? card.brand.color.opacity(0.18) : .white.opacity(0.07)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if card.reconnecting, !card.reconnect.isEmpty {
                ConnectionReconnectBlock(text: card.reconnect) { actions.connect(nil) }
            }
            if let latest = card.latest {
                ConnectionLatestEntry(latest: latest, now: now)
            }
            VStack(alignment: .leading, spacing: Spacing.s16) {
                if let title = card.profileTitle {
                    ConnectionOptionRow(title: Text(verbatim: title)) {
                        Text(verbatim: card.profileLine)
                    } control: {
                        EmptyView()
                    }
                }
                ConnectionSyncRow(card: card, now: now, actions: actions)
            }
            .padding(.vertical, Spacing.s16)
            .overlay(alignment: .top) {
                Rectangle().fill(hairline).frame(height: 1).accessibilityHidden(true)
            }
            .overlay(alignment: .bottom) {
                Rectangle().fill(hairline).frame(height: 1).accessibilityHidden(true)
            }
            if card.toReview > 0 {
                review
            }
            disconnect
        }
    }

    /// Destructive, and what it stops can't be resumed from here: it asks
    /// first (the web's confirm row), with both ways and Cancel.
    private var disconnect: some View {
        Button { askingDisconnect = true } label: {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .close16, textStyle: .subheadline)
                Text(.disconnect)
            }
        }
        .buttonStyle(.dangerCapsule)
        .confirmationDialog(
            Text(.disconnectName(card.name)),
            isPresented: $askingDisconnect,
            titleVisibility: .visible
        ) {
            Button(role: .destructive) {
                Task { await actions.disconnect(false) }
            } label: {
                Text(.disconnect)
            }
            // A connected service is one of the member's services: the card
            // offers to take it out of Your services too
            Button(role: .destructive) {
                Task { await actions.disconnect(true) }
            } label: {
                Text(.disconnectAndRemove(card.name))
            }
        } message: {
            Text(.disconnectWarning(card.name))
        }
    }

    /// The open entries are the website's to settle; the line above counts them.
    private var review: some View {
        Button {
            actions.openWeb(card.reviewHref)
        } label: {
            HStack(spacing: Spacing.s6) {
                Text(.reviewOnTheWebsite)
                GlyphIcon(glyph: .external13)
            }
            .kitFont(.bodySm, weight: .medium)
            .foregroundStyle(.white.opacity(0.8))
        }
        .buttonStyle(.inlineLink)
        .padding(.horizontal, -Spacing.s8)
    }
}

/// The service signed the stored session out, so nothing syncs until it's
/// linked again; what's synced stays (the web's `ServiceReconnect`).
struct ConnectionReconnectBlock: View {
    let text: String
    let connect: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(verbatim: text)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
            Button(action: connect) {
                HStack(spacing: CapsuleSize.md.iconGap) {
                    GlyphIcon(glyph: .plug18, textStyle: .subheadline)
                    Text(.connectAgain)
                }
            }
            .buttonStyle(.primaryCapsule(.md, leadingIcon: true))
        }
        .padding(Spacing.s16)
        // Connect again's own corners plus the padding (22 + 16)
        .background(.black.opacity(0.28), in: .rect(cornerRadius: 38))
    }
}

/// The newest entry in the profile's history (the web's `LatestEntry`):
/// "**Title** — episode", and when it was watched.
struct ConnectionLatestEntry: View {
    let latest: ConnectionCard.Latest
    let now: Date

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let watched = RelativeDate.moment(epochMs: latest.watchedAt, now: now, style: .at, zone: .current)
        // One line; at the largest sizes the moment goes under the title
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s4))
            : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.s16))
        return layout {
            // The episode's name gives way before the title's
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text(verbatim: latest.title)
                    .kitFont(.bodySm, weight: .bold)
                if let episode = latest.episodeTitle {
                    Text(verbatim: " — \(episode)")
                        .kitFont(.bodySm)
                        .layoutPriority(-1)
                }
            }
            .foregroundStyle(.white)
            .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
            .frame(maxWidth: .infinity, alignment: .leading)
            if let watched {
                Text(verbatim: "\(String(localized: .watched)) \(watched)")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                    .fixedSize(horizontal: typeSize.isAccessibilitySize ? false : true, vertical: false)
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
        .background(.black.opacity(0.28), in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }
}
