import Core
import SwiftUI

/// Pure typographic profile identity (`Identity.tsx` + `subpage.ts`),
/// switching cleanly between full Overview identity (1-col `< md`, 2-col wide)
/// and compact subpage identity (`Calendar`, `Library`, `History`, `Circle`).
struct ProfileHeaderView: View {
    let identity: ProfileIdentity
    let watchesOn: [ProfileProviderIcon]
    let watchesOnExtra: Int
    var compact = false
    var onSelectCircle: () -> Void = {}

    @Environment(\.pose) private var pose

    var body: some View {
        if compact {
            CompactProfileHeader(identity: identity)
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 22) {
                ProfileHandleText(username: identity.username, style: .full)

                if pose == .wide {
                    HStack(alignment: .top, spacing: Spacing.s40) {
                        ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                            .frame(maxWidth: .infinity, alignment: .leading)

                        ProfileWatchesOnRow(
                            isOwner: identity.isOwner,
                            watchesOn: watchesOn,
                            watchesOnExtra: watchesOnExtra
                        )
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                } else {
                    ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                    ProfileWatchesOnRow(
                        isOwner: identity.isOwner,
                        watchesOn: watchesOn,
                        watchesOnExtra: watchesOnExtra
                    )
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// Compact horizontal identity bar shown on profile subpages (`< lg`). A
/// member's Follow is a toolbar item (`LibraryProfileActions`).
private struct CompactProfileHeader: View {
    let identity: ProfileIdentity

    var body: some View {
        let episodesWord = identity.episodesCount == 1 ? "episode" : "episodes"

        compactIdentityColumn(episodesWord: episodesWord)
            .padding(.top, Spacing.s8)
    }

    private func compactIdentityColumn(episodesWord: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileHandleText(username: identity.username, style: .compact)
            // One line, as the web's compact counts: Edit and Share left the
            // identity for the toolbar (owner, 10 Dec), so the counts have
            // the room, and where they still don't fit the finished count
            // gives way, never a number cut. One line whatever the answer,
            // so the ghost and the member's counts hold the same height.
            compactCounts(episodesWord: episodesWord)
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
    }

    private func compactCounts(episodesWord: String) -> some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .eye13, size: 13, textStyle: .footnote)
                .foregroundStyle(.white.opacity(0.6))
            if identity.countsFailed || identity.episodesCount == 0 {
                Text(identity.countsFailed ? "Counts unavailable right now" : "No episodes yet")
                    .recordsSnapshotFrame(identity.countsFailed ? "counts-unavailable-compact" : "")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            } else {
                let episodes = "\(identity.episodesCount.formatted()) \(episodesWord)"
                ViewThatFits(in: .horizontal) {
                    countsLine("\(episodes) · \(identity.finishedCount.formatted()) finished")
                    countsLine(episodes)
                }
            }
        }
    }

    private func countsLine(_ text: String) -> some View {
        Text(text)
            .kitFont(.meta)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(0.6))
            .lineLimit(1)
    }
}
