import Core
import SwiftUI

/// The compact identity (`Identity.tsx`'s `CompactIdentity`): the handle over
/// one counts line, at the head of the Library's menu. The rest of the
/// identity (Member since, followers, Watches on) is the menu's detail rows
/// (`LibraryIdentityDetails`); a member's Follow is a toolbar item
/// (`LibraryFollowItem`).
struct ProfileHeaderView: View {
    let identity: ProfileIdentity

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileHandleText(username: identity.username)
            // One line, as the web's compact counts, whatever the answer, so
            // the ghost and the member's counts hold the same height.
            counts
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
        .padding(.top, Spacing.s8)
    }

    private var counts: some View {
        IconLine(.eye13, gap: Spacing.s8, iconStyle: AnyShapeStyle(.white.opacity(0.6))) {
            // Drawn whole, as the web's (`CompactIdentityMeta`): which parts
            // show never follows the width, which a push's frames change (the
            // owner's Duo, 10 Dec: "· 134 finished" popped in mid-push); only
            // the largest type sizes leave the finished count out.
            Text(identity.compactLine(wholeLine: !dynamicTypeSize.isAccessibilitySize))
                .recordsSnapshotFrame(identity.countsFailed ? "counts-unavailable-compact" : "")
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
                .truncationMode(.tail)
        }
    }
}

extension ProfileIdentity {
    /// The compact identity's line: "9,151 episodes · 134 finished", or the
    /// episodes alone where it can't be whole (`wholeLine` false); without
    /// counts, why there are none.
    func compactLine(wholeLine: Bool) -> String {
        guard wholeLine, countsShown, episodesCount > 0 else { return episodesFact }
        return "\(episodesFact) · \(finishedCount.grouped) finished"
    }

    /// The identity pill's line (`LibraryIdentityPill`): a member who follows
    /// you says so first, with their followers, as Slack's subtitle names
    /// the relation; else the compact line.
    func pillLine(wholeLine: Bool) -> String {
        guard !isOwner, followsYou, !countsFailed else { return compactLine(wholeLine: wholeLine) }
        return "Follows you · \(followersCount.grouped) \(followersWord)"
    }

    var followersWord: String { followersCount == 1 ? "follower" : "followers" }
}
