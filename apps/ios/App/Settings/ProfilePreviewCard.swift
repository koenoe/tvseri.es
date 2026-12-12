import Core
import SwiftUI

/// Profile's preview (the board's `st-card`): the handle as typed, the
/// profile's facts and services, and the link visitors open. Facts still
/// to come are ghost lines; failed, they rest unpulsed.
struct ProfilePreviewCard: View {
    let username: String?
    let identity: ProfileIdentity?
    let identityFailed: Bool
    let services: [StreamingService]?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            handle
            if let identity {
                facts(identity)
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    GhostLine(.meta, width: .points(150))
                    GhostLine(.meta, width: .points(190))
                    GhostLine(.meta, width: .points(150))
                }
                .ghostPulse(!identityFailed)
            }
            logos
            foot
        }
        .padding(Spacing.cardPad)
        .frame(maxWidth: .infinity, alignment: .leading)
        .settingsCard()
        .accessibilityElement(children: .combine)
        .accessibilityLabel(Text(.previewAccessibility))
    }

    @ViewBuilder
    private var handle: some View {
        if let username {
            let at = Text(verbatim: "@").foregroundStyle(.white.opacity(0.4))
            Text("\(at)\(Text(verbatim: username))")
                .kitFont(.title2)
                .foregroundStyle(.white)
                .fixedSize(horizontal: false, vertical: true)
        } else {
            GhostLine(.title2, width: .points(120))
                .ghostPulse()
        }
    }

    private func facts(_ identity: ProfileIdentity) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            if let since = RelativeDate.memberSince(from: identity.createdAt, now: .now) {
                fact("Member since \(since)")
            }
            if identity.countsShown {
                fact(String(localized: .previewEpisodes(Self.count(identity.episodesCount, "episode"), identity.finishedCount.formatted())))
                fact(String(localized: .previewPeople(Self.count(identity.followersCount, "follower"), identity.followingCount.formatted())))
            } else {
                // Unread, not zero: one line in place of both (`IdentityMeta`).
                fact(identity.episodesFact)
            }
        }
    }

    private func fact(_ text: String) -> some View {
        Text(text)
            .kitFont(.meta)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(0.6))
    }

    @ViewBuilder
    private var logos: some View {
        if let services, !services.isEmpty {
            HStack(spacing: 6) {
                ForEach(services.prefix(6)) { service in
                    ServiceLogo(service: service, size: 24)
                }
            }
            .padding(.top, 6)
        }
    }

    private var foot: some View {
        HStack(spacing: Spacing.s12) {
            Text(.previewLabel)
                .layoutPriority(1)
            Spacer(minLength: 0)
            Text(verbatim: "tvseri.es/u/\(username ?? "…")")
                .truncationMode(.middle)
        }
        // `ProfilePreview`'s foot: `text-meta text-white/60`.
        .kitFont(.meta)
        .lineLimit(1)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.top, 18)
        .overlay(alignment: .top) {
            Rectangle()
                .fill(.white.opacity(0.12))
                .frame(height: 0.5)
                .padding(.top, 8)
        }
    }

    /// "4,812 episodes", "1 follower".
    private static func count(_ value: Int, _ noun: String) -> String {
        "\(value.formatted()) \(value == 1 ? noun : "\(noun)s")"
    }
}
