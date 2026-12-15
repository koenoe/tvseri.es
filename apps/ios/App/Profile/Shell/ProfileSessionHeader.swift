import Core
import SwiftUI

/// The Library menu's head from its session: the compact identity, one tree,
/// the real header on a placeholder identity until a shelf or the profile
/// answers (`ProfileHeaderPlaceholder`). A member's Follow is a toolbar item
/// (`LibraryProfileActions`).
struct ProfileSessionHeader: View {
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model

    var body: some View {
        let known = session.compactIdentity
        let failed = known == nil && session.overviewError != nil
        header(known)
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
                            look: .line
                        ) {
                            await session.retry(.overview, model: model)
                        }
                    }
                    .recordsSnapshotFrame("profile-header-failed")
                }
            }
    }

    private func header(_ known: ProfileIdentity?) -> some View {
        let isOwner = session.isOwnProfile(model: model)
        let shown = known ?? ProfileHeaderPlaceholder.identity(
            username: session.username,
            owner: isOwner
        )
        let hasOpenSetup = isOwner && (
            session.overview?.owner?.setup != nil
                || model.cached(.homeMe(region: model.me?.region ?? Locale.appRegion))?.setup != nil
        )
        return ProfileHeaderView(identity: shown, hasOpenSetup: hasOpenSetup)
            .placeholderState(known == nil)
            .recordsSnapshotFrame("profile-header")
            .snapshotFramePrefix(known == nil ? "placeholder-" : "")
    }
}

extension ProfileSession {
    /// The compact identity, the handle and the counts alone: any shelf's
    /// answer carries them, so it shows them before the profile answers.
    /// The rest of the identity waits for the profile (`identity`): a shelf
    /// knows no followers, Member since or services, and a line it can't
    /// fill stays a ghost rather than showing "0 followers" (owner's Duo,
    /// 11 Dec).
    var compactIdentity: ProfileIdentity? {
        if let identity { return identity }
        guard let library else { return nil }
        var counts = ProfileHeaderPlaceholder.identity(username: library.username, owner: library.isOwner)
        counts.episodesCount = library.episodesCount
        counts.finishedCount = library.finishedCount
        return counts
    }
}
