import Core
import SwiftUI

/// Pure typographic profile identity (`Identity.tsx` + `subpage.ts`),
/// switching cleanly between full Overview identity (one column)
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

                ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                // Open wide the marks follow the label, not the far end half
                // a display away (owner, 10 Dec: the label floated mid-page).
                ProfileWatchesOnRow(
                    isOwner: identity.isOwner,
                    watchesOn: watchesOn,
                    watchesOnExtra: watchesOnExtra,
                    packed: pose == .wide
                )
                .recordsSnapshotFrame("identity-watches-on")
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// Compact horizontal identity bar shown on profile subpages (`< lg`). A
/// member's Follow is a toolbar item (`LibraryProfileActions`).
private struct CompactProfileHeader: View {
    let identity: ProfileIdentity

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        compactIdentityColumn()
            .padding(.top, Spacing.s8)
    }

    private func compactIdentityColumn() -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileHandleText(username: identity.username, style: .compact)
            // One line, as the web's compact counts: Edit and Share left the
            // identity for the toolbar (owner, 10 Dec), so the counts have
            // the room. One line whatever the answer, so the ghost and the
            // member's counts hold the same height.
            compactCounts()
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
    }

    private func compactCounts() -> some View {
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
                // Drawn whole, as the web's (`CompactIdentityMeta`): the line
                // once its read is in, its ghost until then. Which parts show
                // never follows the width, which a push's frames change (the
                // owner's Duo, 10 Dec: "· 134 finished" popped in mid-push);
                // only the largest type sizes leave the finished count out.
                countsLine(identity.compactCounts(wholeLine: !dynamicTypeSize.isAccessibilitySize))
                    .truncationMode(.tail)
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

extension ProfileIdentity {
    /// The compact identity's counts: "9,151 episodes · 134 finished", or
    /// the episodes alone where the line can't be whole (`wholeLine` false).
    func compactCounts(wholeLine: Bool) -> String {
        let word = episodesCount == 1 ? "episode" : "episodes"
        let episodes = "\(episodesCount.formatted()) \(word)"
        return wholeLine ? "\(episodes) · \(finishedCount.formatted()) finished" : episodes
    }
}
