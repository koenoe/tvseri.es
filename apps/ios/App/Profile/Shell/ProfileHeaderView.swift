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
    let isTogglingFollow: Bool
    var onToggleFollow: () -> Void = {}
    var onSelectCircle: () -> Void = {}
    var onSelectOverview: (() -> Void)? = nil
    /// Your own identity's Share circle beside Edit (LIBRARY-STRUCTURE-10DEC);
    /// nil for a member's, whose page shares from its toolbar.
    var shareURL: URL? = nil

    @Environment(\.pose) private var pose

    var body: some View {
        if compact {
            CompactProfileHeader(
                identity: identity,
                isTogglingFollow: isTogglingFollow,
                onToggleFollow: onToggleFollow,
                onSelectOverview: onSelectOverview,
                shareURL: shareURL
            )
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 22) {
                ProfileHandleText(username: identity.username, style: .full)

                if pose == .wide {
                    HStack(alignment: .top, spacing: Spacing.s40) {
                        ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                            .frame(maxWidth: .infinity, alignment: .leading)

                        VStack(alignment: .leading, spacing: 22) {
                            ProfileWatchesOnRow(
                                isOwner: identity.isOwner,
                                watchesOn: watchesOn,
                                watchesOnExtra: watchesOnExtra
                            )
                            ProfileActionControl(
                                identity: identity,
                                compact: false,
                                isTogglingFollow: isTogglingFollow,
                                onToggleFollow: onToggleFollow,
                                shareURL: shareURL
                            )
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                } else {
                    ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                    ProfileWatchesOnRow(
                        isOwner: identity.isOwner,
                        watchesOn: watchesOn,
                        watchesOnExtra: watchesOnExtra
                    )
                    ProfileActionControl(
                        identity: identity,
                        compact: false,
                        isTogglingFollow: isTogglingFollow,
                        onToggleFollow: onToggleFollow,
                        shareURL: shareURL
                    )
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// Compact horizontal identity bar shown on profile subpages (`< lg`).
private struct CompactProfileHeader: View {
    let identity: ProfileIdentity
    let isTogglingFollow: Bool
    let onToggleFollow: () -> Void
    let onSelectOverview: (() -> Void)?
    let shareURL: URL?

    var body: some View {
        let episodesWord = identity.episodesCount == 1 ? "episode" : "episodes"

        HStack(alignment: .center, spacing: Spacing.s12) {
            if let onSelectOverview {
                Button(action: onSelectOverview) {
                    compactIdentityColumn(episodesWord: episodesWord)
                }
                .buttonStyle(.plain)
                .contentShape(Rectangle())
                .accessibilityHint("Shows profile overview")
            } else {
                compactIdentityColumn(episodesWord: episodesWord)
            }

            // The buttons never truncate (LIBRARY-STRUCTURE-10DEC); the
            // identity column gives way instead.
            ProfileActionControl(
                identity: identity,
                compact: true,
                isTogglingFollow: isTogglingFollow,
                onToggleFollow: onToggleFollow,
                shareURL: shareURL
            )
            .fixedSize()
        }
        .padding(.top, Spacing.s8)
    }

    private func compactIdentityColumn(episodesWord: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileHandleText(username: identity.username, style: .compact)
            // Two lines before it ever cuts a count off, and both always
            // held: the ghost's counts and the member's may wrap differently,
            // and the header must not change height when they land (the
            // web's compact counts are one fixed line).
            ZStack(alignment: .topLeading) {
                // Unredacted: redacted, it holds one line, not two.
                Text(verbatim: "0\n0")
                    .kitFont(.meta)
                    .unredacted()
                    .hidden()
                    .accessibilityHidden(true)
                compactCounts(episodesWord: episodesWord)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
    }

    private func compactCounts(episodesWord: String) -> some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .eye13, size: 13, textStyle: .footnote)
                .foregroundStyle(.white.opacity(0.6))
            if identity.episodesCount == 0 {
                Text("No episodes yet")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            } else {
                Text("\(identity.episodesCount.formatted()) \(episodesWord) · \(identity.finishedCount.formatted()) finished")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// Owner Edit / Visitor Follow / Unavailable action control matching `ProfileAction.tsx`
/// using the shared Home `BorderedCapsule` and `PrimaryCapsule` kit styles.
private struct ProfileActionControl: View {
    let identity: ProfileIdentity
    let compact: Bool
    let isTogglingFollow: Bool
    let onToggleFollow: () -> Void
    var shareURL: URL? = nil

    @Environment(\.redactionReasons) private var redaction
    @Environment(\.openSettings) private var openSettings

    /// A flat ghost in its own box until the identity is known; your own
    /// Share circle after it, 8 apart.
    var body: some View {
        let ghost = redaction.contains(.placeholder)
        HStack(spacing: Spacing.s8) {
            control
                .ghostFace(Capsule(), active: ghost)
            if identity.isOwner, let shareURL {
                ProfileShareCircle(url: shareURL)
                    .ghostFace(Circle(), active: ghost)
            }
        }
    }

    @ViewBuilder
    private var control: some View {
        let capsuleSize: CapsuleSize = compact ? .sm : .md
        if identity.isOwner {
            Button { openSettings(.profile) } label: {
                HStack(spacing: Spacing.s8) {
                    GlyphIcon(glyph: .pencil15, size: 16, textStyle: .subheadline)
                    Text(compact ? "Edit" : "Edit profile")
                }
            }
            .buttonStyle(.borderedCapsule(capsuleSize, leadingIcon: true, fullWidth: !compact))
        } else if let following = identity.following {
            if following {
                Button(action: onToggleFollow) {
                    followLabel(following: true)
                }
                .buttonStyle(.borderedCapsule(capsuleSize, leadingIcon: true, active: true, fullWidth: !compact))
                .disabled(isTogglingFollow)
            } else {
                Button(action: onToggleFollow) {
                    followLabel(following: false)
                }
                .buttonStyle(.primaryCapsule(capsuleSize, leadingIcon: true, fullWidth: !compact))
                .disabled(isTogglingFollow)
            }
        } else {
            Button {} label: {
                followLabel(following: false)
            }
            .buttonStyle(.borderedCapsule(capsuleSize, leadingIcon: true, fullWidth: !compact))
            .disabled(true)
            .accessibilityLabel("Follow, unavailable right now")
        }
    }

    private func followLabel(following: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: following ? .userCheck15 : .userPlus15, size: 16, textStyle: .subheadline)
            Text(following ? "Following" : "Follow")
        }
    }
}
