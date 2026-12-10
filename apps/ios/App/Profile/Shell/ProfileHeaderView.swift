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
                                onToggleFollow: onToggleFollow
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

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s12) {
            compactIdentityColumn()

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
            if identity.episodesCount == 0 {
                Text("No episodes yet")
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

/// A member's Follow / Following / Unavailable (`ProfileAction.tsx`) with
/// the shared `BorderedCapsule` and `PrimaryCapsule` kit styles. Your own
/// identity has none: Edit and Share are the Library's toolbar items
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
        }
    }

    private func followLabel(following: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: following ? .userCheck15 : .userPlus15, size: 16, textStyle: .subheadline)
            Text(following ? "Following" : "Follow")
        }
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
