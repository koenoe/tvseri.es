import Core
import SwiftUI

/// Web `IdentityLines` + `IdentityMeta`, less the counts the compact identity
/// above them already says: Member since, and followers · following with a
/// member's Follows you pill. Quiet lines in the Library menu's details
/// (`LibraryIdentityDetails`), never a button: the menu's Circle row is the
/// way to the circle.
struct ProfileIdentityMetaLines: View {
    let identity: ProfileIdentity

    @Environment(\.today) private var today

    /// `BadgePill`'s relation height.
    private static let pillHeight: CGFloat = 22

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if let since = RelativeDate.memberSince(from: identity.createdAt, now: today) {
                HStack(spacing: 10) {
                    GlyphIcon(glyph: .calendar13, size: 15, textStyle: .subheadline)
                    Text("Member since \(since)")
                        .lineLimit(1)
                }
                .recordsSnapshotFrame("identity-since")
            }
            circle
        }
        // `text-[14px] leading-[normal]` (`IdentityLines`): bodySm on Inter's own line.
        .kitFont(.bodySm, lineHeight: 17)
        .foregroundStyle(.white.opacity(0.7))
    }

    private var circle: some View {
        let followers = Text(identity.followersCount, format: .number)
            .fontWeight(.semibold)
            .foregroundStyle(.white)
        let following = Text(identity.followingCount, format: .number)
            .fontWeight(.semibold)
            .foregroundStyle(.white)
        return FlowLayout(spacing: 10, lineSpacing: Spacing.s8) {
            HStack(spacing: 10) {
                GlyphIcon(glyph: .users15, size: 15, textStyle: .subheadline)
                if identity.countsFailed {
                    Text("Followers and following")
                } else {
                    Text("\(followers) \(identity.followersWord) · \(following) following")
                        .monospacedDigit()
                }
            }
            // A member's line holds the Follows you pill's height whether or
            // not it comes, so the ghost (which has it) and a member who
            // doesn't follow you stand as tall.
            .frame(minHeight: identity.isOwner ? nil : Self.pillHeight)
            if identity.followsYou && !identity.isOwner {
                BadgePill(text: "Follows you", variant: .relation)
            }
        }
        .accessibilityElement(children: .combine)
        .recordsSnapshotFrame("identity-circle")
    }
}
