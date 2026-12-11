import Core
import SwiftUI

/// A profile page's header from its session: one tree, the real header on a
/// placeholder identity until the profile answers (`ProfileHeaderPlaceholder`).
/// A member's Follow is a toolbar item (`LibraryProfileActions`).
struct ProfileSessionHeader: View {
    @Bindable var session: ProfileSession
    var compact = false
    var onSelectCircle: () -> Void = {}
    /// A page's header sits at the page margin; the Library's menu sets its own.
    var pageInset = true

    @Environment(AppModel.self) private var model

    var body: some View {
        let identity = session.identity
        let failed = identity == nil && compactCounts == nil && session.overviewError != nil
        header(identity)
            // Nothing says who they are: the web's failed card lies over the
            // identity's own placeholder (`IdentityError`), so the header
            // keeps its height when it fails and when Try again lands.
            .opacity(failed ? 0 : 1)
            .allowsHitTesting(!failed)
            .accessibilityHidden(failed)
            .overlay {
                if failed {
                    GeometryReader { room in
                        RetryLine(
                            message: "Profile didn’t load.",
                            // The block's 16 padding each way inside the room.
                            minHeight: max(0, room.size.height - 2 * Spacing.s16),
                            look: compact ? .line : .block
                        ) {
                            await session.retry(.overview, model: model)
                        }
                    }
                    .recordsSnapshotFrame("profile-header-failed")
                    .padding(.horizontal, pageInset ? Spacing.page : 0)
                    .padding(.top, pageInset ? Spacing.s16 : 0)
                }
            }
    }

    private func header(_ identity: ProfileIdentity?) -> some View {
        let known = identity ?? compactCounts
        let shown = known ?? ProfileHeaderPlaceholder.identity(
            username: session.username,
            owner: session.isOwnProfile(model: model)
        )
        return ProfileHeaderView(
            identity: shown,
            watchesOn: identity == nil ? shown.watchesOn : session.watchesOn,
            watchesOnExtra: identity == nil ? shown.watchesOnExtra : session.watchesOnExtra,
            compact: compact,
            onSelectCircle: onSelectCircle
        )
        .placeholderState(known == nil)
        .recordsSnapshotFrame("profile-header")
        .snapshotFramePrefix(known == nil ? "placeholder-" : "")
        .padding(.horizontal, pageInset ? Spacing.page : 0)
        .padding(.top, pageInset ? Spacing.s16 : 0)
    }

    /// The compact identity is the handle and the counts alone, which any
    /// shelf's answer carries, so it shows them before the profile answers.
    /// The full one waits for the profile: a shelf knows no followers,
    /// Member since or services, and a line it can't fill stays a ghost
    /// rather than showing "0 followers" (owner's Duo, 11 Dec).
    private var compactCounts: ProfileIdentity? {
        guard compact, let library = session.library else { return nil }
        var counts = ProfileHeaderPlaceholder.identity(username: library.username, owner: library.isOwner)
        counts.episodesCount = library.episodesCount
        counts.finishedCount = library.finishedCount
        return counts
    }
}
