import Core
import SwiftUI

/// Web `PersonRow` (`components/circle/PersonRow.tsx`): unified member card
/// (`bg-white/3.5 r-16`) reused across Owner Circle, Visitor Circle, and
/// `ProfileSocialSheet`. `< md` uses a 2-row stack + `36×36` chevron circle;
/// `>= md` expands to a 3-column row (`text | FollowButton | 36×36 chevron`).
struct ProfileCirclePersonRow: View {
    let username: String
    let isMe: Bool
    let isFollowing: Bool
    let followsYou: Bool
    let showFollowsYouBadge: Bool
    let isBusy: Bool
    let sharedCount: Int?
    let level: SeriesMe.TasteLevel?
    let levelWord: String?
    let proofLine: String?
    let watching: ProfileCircle.WatchingNow?
    var onOpenProfile: (() -> Void)? = nil
    var onToggleFollow: () -> Void

    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction

    init(
        ownerRow: ProfileCircle.OwnerRow,
        isFollowing: Bool,
        isBusy: Bool,
        showFollowsYouBadge: Bool,
        onOpenProfile: (() -> Void)? = nil,
        onToggleFollow: @escaping () -> Void
    ) {
        self.username = ownerRow.username
        self.isMe = false
        self.isFollowing = isFollowing
        self.followsYou = ownerRow.followsYou
        self.showFollowsYouBadge = showFollowsYouBadge
        self.isBusy = isBusy
        self.sharedCount = ownerRow.sharedCount
        self.level = ownerRow.level
        self.levelWord = ownerRow.levelWord
        self.proofLine = ownerRow.proofLine
        self.watching = ownerRow.watching
        self.onOpenProfile = onOpenProfile
        self.onToggleFollow = onToggleFollow
    }

    init(
        person: ProfileSocialPage.Person,
        isFollowing: Bool,
        isBusy: Bool,
        onOpenProfile: (() -> Void)? = nil,
        onToggleFollow: @escaping () -> Void
    ) {
        self.username = person.username
        self.isMe = person.isMe
        self.isFollowing = isFollowing
        self.followsYou = person.isFollower
        self.showFollowsYouBadge = person.isFollower
        self.isBusy = isBusy
        self.sharedCount = nil
        self.level = nil
        self.levelWord = nil
        self.proofLine = nil
        self.watching = person.watching
        self.onOpenProfile = onOpenProfile
        self.onToggleFollow = onToggleFollow
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let badgeText: String? = if isMe {
            "It’s you"
        } else if showFollowsYouBadge && followsYou {
            "Follows you"
        } else {
            nil
        }

        Group {
            if kitWide {
                HStack(alignment: .center, spacing: Spacing.s20) {
                    profileLink {
                        textStack(badgeText: badgeText)
                    }

                    if !isMe {
                        followButton
                    }

                    profileLink {
                        chevronCircle
                    }
                }
                .padding(.vertical, Spacing.s20)
                .padding(.leading, Spacing.s24)
                .padding(.trailing, Spacing.s20)
            } else {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(alignment: .top, spacing: 14) {
                        profileLink {
                            textStack(badgeText: nil)
                        }

                        profileLink {
                            chevronCircle
                        }
                    }

                    if !isMe || badgeText != nil {
                        HStack(alignment: .center, spacing: Spacing.s12) {
                            if !isMe {
                                followButton
                            }
                            Spacer(minLength: 0)
                            if let badgeText {
                                BadgePill(text: badgeText, variant: .relation)
                            }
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
        if let onOpenProfile {
            Button(action: onOpenProfile) {
                label()
                    .contentShape(.rect)
            }
            .buttonStyle(TileButton())
        } else {
            NavigationLink(value: MemberRoute(username: username)) {
                label()
                    .contentShape(.rect)
            }
            .buttonStyle(TileButton())
        }
    }

    private func textStack(badgeText: String?) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 10) {
                Text("@\(username)")
                    .font(
                        Font.custom(KitFont.Face.inter.name, size: kitWide ? 17 : 16, relativeTo: .headline)
                            .weight(.semibold)
                    )
                    .foregroundStyle(.white)
                    .lineLimit(1)

                if let sharedCount, sharedCount > 0 {
                    HStack(spacing: 5) {
                        GlyphIcon(glyph: .show13, size: 13)
                            .accessibilityHidden(true)
                        Text("\(sharedCount) shared series")
                            .font(
                                Font.custom(KitFont.Face.inter.name, size: 12.5, relativeTo: .footnote)
                                    .weight(.medium)
                            )
                            .monospacedDigit()
                            .lineLimit(1)
                    }
                    .foregroundStyle(.white.opacity(0.7))
                    .fixedSize(horizontal: true, vertical: false)
                }

                if kitWide, let badgeText {
                    BadgePill(text: badgeText, variant: .relation)
                }

                Spacer(minLength: 0)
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

            HStack(spacing: Spacing.s6) {
                if let watching {
                    GlyphIcon(glyph: .progress13, size: 13)
                        .foregroundStyle(Color.cyan)
                        .accessibilityHidden(true)
                    Text("Watching")
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: true, vertical: false)
                    Text(watching.title)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(1)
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
                let resolved = TasteLevelTheme.resolve(level)
                let word = levelWord ?? resolved.word
                Text(word)
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(resolved.color)
                    .fixedSize(horizontal: true, vertical: false)
            } else {
                Text("No level yet")
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.55))
                    .fixedSize(horizontal: true, vertical: false)
            }
        }
    }

    /// A flat ghost in its own box until the viewer's follow state is known
    /// (the row drawn on a placeholder answer).
    private var followButton: some View {
        followControl
            .ghostFace(Capsule(), active: redaction.contains(.placeholder))
    }

    @ViewBuilder
    private var followControl: some View {
        let label = isFollowing ? "Following" : (followsYou ? "Follow back" : "Follow")
        let content = HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: isFollowing ? .userCheck15 : .userPlus15, size: 16, textStyle: .subheadline)
                .accessibilityHidden(true)
            Text(label)
                .fixedSize(horizontal: true, vertical: false)
        }

        if isFollowing {
            Button(action: onToggleFollow) {
                content
            }
            .buttonStyle(.borderedCapsule(.sm, leadingIcon: true, active: true))
            .disabled(isBusy)
        } else {
            Button(action: onToggleFollow) {
                content
            }
            .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
            .disabled(isBusy)
        }
    }

    private var chevronCircle: some View {
        GlyphIcon(glyph: .chevronRight16, size: 16)
            .foregroundStyle(.white.opacity(0.7))
            .frame(width: 36, height: 36)
            .background(.white.opacity(0.06), in: .circle)
            .frame(minWidth: 44, minHeight: 44)
            .contentShape(.circle)
            .padding(-Spacing.s4)
            .accessibilityHidden(true)
    }
}
