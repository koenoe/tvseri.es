import Core
import SwiftUI

/// Web `IdentityLines` + `IdentityMeta`: three metadata rows (`Member since`,
/// `episodes, finished`, and tappable `followers · following` link with optional
/// visitor `Follows you` relation pill).
struct ProfileIdentityMetaLines: View {
    let identity: ProfileIdentity
    let onSelectCircle: () -> Void

    @Environment(\.today) private var today

    /// The link's hit area reaches past its 17 pt line to 44 pt tall
    /// (LB11), clear and out of the layout, so nothing moves.
    private static let reach: CGFloat = 14
    /// `BadgePill`'s relation height.
    private static let pillHeight: CGFloat = 22

    var body: some View {
        let followersCount = Text(identity.followersCount, format: .number)
            .fontWeight(.semibold)
            .foregroundStyle(.white)
        let followingCount = Text(identity.followingCount, format: .number)
            .fontWeight(.semibold)
            .foregroundStyle(.white)
        let followersWord = identity.followersCount == 1 ? "follower" : "followers"
        let episodesWord = identity.episodesCount == 1 ? "episode" : "episodes"

        VStack(alignment: .leading, spacing: Spacing.s12) {
            if let since = RelativeDate.memberSince(from: identity.createdAt, now: today) {
                HStack(spacing: 10) {
                    GlyphIcon(glyph: .calendar13, size: 15, textStyle: .subheadline)
                    Text("Member since \(since)")
                }
                .recordsSnapshotFrame("identity-since")
            }

            HStack(spacing: 10) {
                GlyphIcon(glyph: .eye13, size: 15, textStyle: .subheadline)
                if identity.countsFailed {
                    // The counts' read failed: they're 0, not no episodes.
                    Text("Counts unavailable right now")
                        .recordsSnapshotFrame("counts-unavailable")
                } else if identity.episodesCount == 0 {
                    Text("No episodes yet")
                } else {
                    Text("\(identity.episodesCount.formatted()) \(episodesWord), \(identity.finishedCount.formatted()) finished")
                        .monospacedDigit()
                }
            }
            .recordsSnapshotFrame("identity-counts")

            Button(action: onSelectCircle) {
                FlowLayout(spacing: 10, lineSpacing: Spacing.s8) {
                    HStack(spacing: 10) {
                        GlyphIcon(glyph: .users15, size: 15, textStyle: .subheadline)
                        if identity.countsFailed {
                            Text("Followers and following")
                        } else {
                            Text("\(followersCount) \(followersWord) · \(followingCount) following")
                                .monospacedDigit()
                        }
                    }
                    // A member's line holds the Follows you pill's height
                    // whether or not it comes, so the ghost (which has it)
                    // and a member who doesn't follow you stand as tall.
                    .frame(minHeight: identity.isOwner ? nil : Self.pillHeight)
                    if identity.followsYou && !identity.isOwner {
                        BadgePill(text: "Follows you", variant: .relation)
                    }
                }
                .padding(.vertical, Self.reach)
                .contentShape(.rect)
                .padding(.vertical, -Self.reach)
            }
            .recordsSnapshotFrame("identity-circle")
            .buttonStyle(.plain)
            .accessibilityLabel(
                identity.countsFailed
                    ? "Followers and following"
                    : "\(identity.followersCount) \(followersWord), \(identity.followingCount) following"
            )
        }
        // `text-[14px] leading-[normal]` (`IdentityLines`): bodySm on Inter's own line.
        .kitFont(.bodySm, lineHeight: 17)
        .foregroundStyle(.white.opacity(0.7))
    }
}
