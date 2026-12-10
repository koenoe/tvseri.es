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

    @Environment(\.pose) private var pose

    var body: some View {
        if compact {
            CompactProfileHeader(
                identity: identity,
                isTogglingFollow: isTogglingFollow,
                onToggleFollow: onToggleFollow
            )
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: 22) {
                ProfileHandleText(username: identity.username, style: .full)

                if pose == .wide {
                    // Watches on under the lines, its marks beside its label;
                    // the action (a member's Follow) in the second column.
                    HStack(alignment: .top, spacing: Spacing.s40) {
                        VStack(alignment: .leading, spacing: 22) {
                            ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                            ProfileWatchesOnRow(
                                isOwner: identity.isOwner,
                                watchesOn: watchesOn,
                                watchesOnExtra: watchesOnExtra,
                                packed: true
                            )
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)

                        ProfileActionControl(
                            identity: identity,
                            compact: false,
                            isTogglingFollow: isTogglingFollow,
                            onToggleFollow: onToggleFollow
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
                    ProfileActionControl(
                        identity: identity,
                        compact: false,
                        isTogglingFollow: isTogglingFollow,
                        onToggleFollow: onToggleFollow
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

    var body: some View {
        let episodesWord = identity.episodesCount == 1 ? "episode" : "episodes"

        HStack(alignment: .center, spacing: Spacing.s12) {
            compactIdentityColumn(episodesWord: episodesWord)

            // A member's Follow never truncates (LIBRARY-STRUCTURE-10DEC);
            // the identity column gives way instead.
            ProfileActionControl(
                identity: identity,
                compact: true,
                isTogglingFollow: isTogglingFollow,
                onToggleFollow: onToggleFollow
            )
            .fixedSize()
        }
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

/// A member's Follow / Following / Unavailable (`ProfileAction.tsx`) with
/// the shared `BorderedCapsule` and `PrimaryCapsule` kit styles. Your own
/// identity has none: Edit is the Library's toolbar item
/// (`LibraryProfileActions`), each action once (owner, 10 Dec). Follow stays
/// here: the toolbar doesn't carry it, and it shows the viewer's state.
private struct ProfileActionControl: View {
    let identity: ProfileIdentity
    let compact: Bool
    let isTogglingFollow: Bool
    let onToggleFollow: () -> Void

    @Environment(\.redactionReasons) private var redaction

    /// A flat ghost in its own box until the identity is known.
    var body: some View {
        if !identity.isOwner {
            control
                .ghostFace(Capsule(), active: redaction.contains(.placeholder))
        }
    }

    @ViewBuilder
    private var control: some View {
        let capsuleSize: CapsuleSize = compact ? .sm : .md
        if let following = identity.following {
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
            .recordsSnapshotFrame("follow-unavailable")
        }
    }

    private func followLabel(following: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: following ? .userCheck15 : .userPlus15, size: 16, textStyle: .subheadline)
            Text(following ? "Following" : "Follow")
        }
    }
}
