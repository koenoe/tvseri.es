import Core
import SwiftUI

/// Web `PersonRow` (`components/circle/PersonRow.tsx`): unified member card
/// (`bg-white/3.5 r-16`) reused across Owner Circle and Visitor Circle. `< md` uses a 2-row stack + `36×36` chevron circle;
/// `>= md` expands to a 3-column row (`text | FollowButton | 36×36 chevron`).
struct ProfileCirclePersonRow: View {
    let username: String
    let isMe: Bool
    let isFollowing: Bool
    let followsYou: Bool
    /// The server's tags on a member's Circle ("Follows you", "It’s you").
    let tags: [String]
    let isBusy: Bool
    /// "34 shared series"; nil where the row has none (a social page's).
    let sharedLine: String?
    let level: SeriesMe.TasteLevel?
    let levelWord: String?
    let proofLine: String?
    let watching: ProfileCircle.WatchingNow?
    var onToggleFollow: () -> Void

    /// The row pushes the member's Library on the stack it's in.
    @Environment(\.memberNavigator) private var members
    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction

    init(
        ownerRow: ProfileCircle.OwnerRow,
        isFollowing: Bool,
        isBusy: Bool,
        onToggleFollow: @escaping () -> Void
    ) {
        self.username = ownerRow.username
        self.isMe = false
        self.isFollowing = isFollowing
        self.followsYou = ownerRow.followsYou
        // The group's title says who follows whom.
        self.tags = []
        self.isBusy = isBusy
        self.sharedLine = ownerRow.sharedCount > 0 ? ownerRow.sharedLine : nil
        self.level = ownerRow.level
        self.levelWord = ownerRow.levelWord
        self.proofLine = ownerRow.proofLine
        self.watching = ownerRow.watching
        self.onToggleFollow = onToggleFollow
    }

    init(
        person: ProfileSocialPage.Person,
        isFollowing: Bool,
        isBusy: Bool,
        onToggleFollow: @escaping () -> Void
    ) {
        self.username = person.username
        self.isMe = person.isMe
        self.isFollowing = isFollowing
        self.followsYou = person.isFollower
        self.tags = person.tags
        self.isBusy = isBusy
        self.sharedLine = nil
        self.level = nil
        self.levelWord = nil
        self.proofLine = nil
        self.watching = person.watching
        self.onToggleFollow = onToggleFollow
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)

        Group {
            if kitWide {
                HStack(alignment: .center, spacing: Spacing.s20) {
                    profileLink {
                        textStack(showsTags: true)
                    }

                    if !isMe {
                        followButton
                    }

                    chevronLink
                }
                .padding(.vertical, Spacing.s20)
                .padding(.leading, Spacing.s24)
                .padding(.trailing, Spacing.s20)
            } else {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(alignment: .top, spacing: 14) {
                        profileLink {
                            textStack(showsTags: false)
                        }

                        chevronLink
                    }

                    if !isMe || !tags.isEmpty {
                        HStack(alignment: .center, spacing: Spacing.s12) {
                            if !isMe {
                                followButton
                            }
                            Spacer(minLength: 0)
                            tagPills
                        }
                    }
                }
                .padding(Spacing.s16)
            }
        }
        .background(.white.opacity(0.035), in: shape)
    }

    @ViewBuilder
    private func profileLink<Content: View>(@ViewBuilder label: () -> Content) -> some View {
        Button {
            members?.open(username)
        } label: {
            label()
                .contentShape(.rect)
        }
        .buttonStyle(TileButton())
    }

    private var tagPills: some View {
        ForEach(tags, id: \.self) { tag in
            BadgePill(text: tag, variant: .relation)
        }
    }

    private var handle: some View {
        Text("@\(username)")
            .kitFont(.title3, size: kitWide ? 17 : 16, lineHeight: 24)
            .foregroundStyle(.white)
            .recordsSnapshotFrame("circle-row-handle")
    }

    private func headLine(showsShared: Bool, showsTags: Bool) -> some View {
        HStack(spacing: 10) {
            handle.fixedSize(horizontal: true, vertical: false)

            if showsShared, let sharedLine, !sharedLine.isEmpty {
                IconLine(.show13, font: .caption, gap: 5) {
                    Text(sharedLine)
                        .kitFont(.caption, weight: .medium, size: 12.5)
                        .monospacedDigit()
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.7))
                .fixedSize(horizontal: true, vertical: false)
                .recordsSnapshotFrame("circle-row-shared")
            }

            if kitWide, showsTags {
                tagPills
            }

            Spacer(minLength: 0)
        }
    }

    private func textStack(showsTags: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            // The handle is never cut (owner, 11 Dec): where the line is
            // short of room the shared count goes first, then the tags; a
            // handle too long for the line alone truncates as the last resort.
            ViewThatFits(in: .horizontal) {
                headLine(showsShared: true, showsTags: showsTags)
                headLine(showsShared: false, showsTags: showsTags)
                headLine(showsShared: false, showsTags: false)
                handle.lineLimit(1)
            }
            .frame(minHeight: 24)

            if proofLine != nil || (level != nil && level != .unknown) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: Spacing.s8) {
                        matchBadge

                        if let proofLine, !proofLine.isEmpty {
                            Text(proofLine)
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }

                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        matchBadge

                        if let proofLine, !proofLine.isEmpty {
                            Text(proofLine)
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(2)
                        }
                    }
                }
                .frame(minHeight: 20)
                .padding(.top, Spacing.s4)
            }

            Group {
                if let watching {
                    IconLine(.progress13, iconStyle: AnyShapeStyle(.ghostless(.cyan))) {
                        HStack(spacing: Spacing.s6) {
                            Text("Watching")
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .fixedSize(horizontal: true, vertical: false)
                            Text(watching.title)
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.8))
                                .lineLimit(1)
                        }
                    }
                } else {
                    Text("Not watching anything right now")
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
            .frame(minHeight: 20)
            .padding(.top, Spacing.s6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var matchBadge: some View {
        HStack(spacing: Spacing.s8) {
            TasteLevelMeter(level: level, size: .row)

            if let level, level != .unknown {
                let resolved = TasteLevelTheme.resolve(level, redaction: redaction)
                let word = levelWord ?? resolved.word
                Text(word)
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(resolved.color)
                    .fixedSize(horizontal: true, vertical: false)
            } else {
                // `LevelLine`: no level is `text-white/80`.
                Text("No level yet")
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: true, vertical: false)
            }
        }
    }

    /// A flat ghost in its own box until the viewer's follow state is known
    /// (the row drawn on a placeholder answer).
    private var followButton: some View {
        followControl
            .ghostFace(Capsule(), active: redaction.isGhost)
    }

    /// One bordered capsule for both states, Following lit: a list of people
    /// is no place for a white primary on every row (LB49).
    private var followControl: some View {
        let label = isFollowing ? "Following" : (followsYou ? "Follow back" : "Follow")
        return Button(action: onToggleFollow) {
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: isFollowing ? .userCheck15 : .userPlus15, size: 16, textStyle: .subheadline)
                    .accessibilityHidden(true)
                Text(label)
                    .fixedSize(horizontal: true, vertical: false)
            }
        }
        .buttonStyle(.borderedCapsule(.sm, leadingIcon: true, active: isFollowing))
        .disabled(isBusy)
    }

    /// The words beside it are the same button, with a name.
    private var chevronLink: some View {
        profileLink { chevronCircle }
            .accessibilityHidden(true)
    }

    private var chevronCircle: some View {
        GlyphIcon(glyph: .chevronRight16, size: 16)
            .foregroundStyle(.white.opacity(0.7))
            .frame(width: 36, height: 36)
            .background(.white.opacity(0.06), in: .circle)
            .frame(minWidth: 44, minHeight: 44)
            .contentShape(.circle)
            .padding(-Spacing.s4)
    }
}
