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
    var onOpenSettings: () -> Void = {}

    @Environment(\.pose) private var pose

    var body: some View {
        if compact {
            CompactProfileHeader(
                identity: identity,
                isTogglingFollow: isTogglingFollow,
                onToggleFollow: onToggleFollow,
                onSelectOverview: onSelectOverview,
                onOpenSettings: onOpenSettings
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
                                watchesOnExtra: watchesOnExtra,
                                onOpenSettings: onOpenSettings
                            )
                            ProfileActionControl(
                                identity: identity,
                                size: .sidebar,
                                isTogglingFollow: isTogglingFollow,
                                onToggleFollow: onToggleFollow,
                                onOpenSettings: onOpenSettings
                            )
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                } else {
                    ProfileIdentityMetaLines(identity: identity, onSelectCircle: onSelectCircle)
                    ProfileWatchesOnRow(
                        isOwner: identity.isOwner,
                        watchesOn: watchesOn,
                        watchesOnExtra: watchesOnExtra,
                        onOpenSettings: onOpenSettings
                    )
                    ProfileActionControl(
                        identity: identity,
                        size: .sidebar,
                        isTogglingFollow: isTogglingFollow,
                        onToggleFollow: onToggleFollow,
                        onOpenSettings: onOpenSettings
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
    let onOpenSettings: () -> Void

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

            ProfileActionControl(
                identity: identity,
                size: .compact,
                isTogglingFollow: isTogglingFollow,
                onToggleFollow: onToggleFollow,
                onOpenSettings: onOpenSettings
            )
        }
        .padding(.top, Spacing.s8)
    }

    private func compactIdentityColumn(episodesWord: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileHandleText(username: identity.username, style: .compact)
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
                        .lineLimit(1)
                }
            }
        }
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
    }
}

/// Owner Edit / Visitor Follow / Unavailable action control matching `ProfileAction.tsx`.
private struct ProfileActionControl: View {
    let identity: ProfileIdentity
    let size: ProfileActionButtonStyle.Size
    let isTogglingFollow: Bool
    let onToggleFollow: () -> Void
    let onOpenSettings: () -> Void

    var body: some View {
        let compact = size != .sidebar
        if identity.isOwner {
            Button(action: onOpenSettings) {
                HStack(spacing: Spacing.s8) {
                    GlyphIcon(glyph: .pencil15, size: compact ? 16 : 15, textStyle: .subheadline)
                    Text(compact ? "Edit" : "Edit profile")
                }
            }
            .buttonStyle(ProfileActionButtonStyle(size: size, filled: false, isEdit: true))
        } else if let following = identity.following {
            Button(action: onToggleFollow) {
                HStack(spacing: Spacing.s8) {
                    GlyphIcon(glyph: following ? .userCheck15 : .userPlus15, size: 15, textStyle: .subheadline)
                    Text(following ? "Following" : "Follow")
                }
            }
            .buttonStyle(ProfileActionButtonStyle(size: size, filled: !following, isEdit: false))
            .disabled(isTogglingFollow)
        } else {
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .userPlus15, size: 15, textStyle: .subheadline)
                Text("Follow")
            }
            .font(Font.custom(KitFont.Face.inter.name, size: compact ? 13 : 14, relativeTo: .subheadline).weight(compact ? .semibold : .medium))
            .foregroundStyle(.white.opacity(0.4))
            .frame(maxWidth: compact ? nil : .infinity)
            .frame(height: compact ? 32 : 42)
            .padding(.leading, compact ? 12 : 18)
            .padding(.trailing, compact ? 14 : 18)
            .overlay {
                RoundedRectangle(cornerRadius: compact ? 16 : 10)
                    .strokeBorder(.white.opacity(0.15), lineWidth: 2)
            }
            .accessibilityLabel("Follow, unavailable right now")
        }
    }
}
