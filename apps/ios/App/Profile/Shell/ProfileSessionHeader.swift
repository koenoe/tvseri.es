import Core
import SwiftUI

/// A profile page's header from its session: one tree, the real header on a
/// placeholder identity until the profile answers (`ProfileHeaderPlaceholder`),
/// its Follow pressed with the toast's Undo.
struct ProfileSessionHeader: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var compact = false
    var onSelectCircle: () -> Void = {}
    /// A page's header sits at the page margin; the Library's menu sets its own.
    var pageInset = true

    @Environment(AppModel.self) private var model

    var body: some View {
        let identity = session.identity
        let failed = identity == nil && session.overviewError != nil && !session.loadingOverview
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
                            Task { await session.loadOverview(model: model, force: true) }
                        }
                    }
                    .recordsSnapshotFrame("profile-header-failed")
                    .padding(.horizontal, pageInset ? Spacing.page : 0)
                    .padding(.top, pageInset ? Spacing.s16 : 0)
                }
            }
    }

    private func header(_ identity: ProfileIdentity?) -> some View {
        let shown = identity ?? ProfileHeaderPlaceholder.identity(
            username: session.username,
            owner: session.isOwnProfile(model: model)
        )
        return ProfileHeaderView(
            identity: shown,
            watchesOn: identity == nil ? shown.watchesOn : session.watchesOn,
            watchesOnExtra: identity == nil ? shown.watchesOnExtra : session.watchesOnExtra,
            compact: compact,
            isTogglingFollow: session.isTogglingFollow,
            onToggleFollow: {
                Task { await session.pressFollow(model: model, toast: toast) }
            },
            onSelectCircle: onSelectCircle
        )
        .placeholderState(identity == nil)
        .recordsSnapshotFrame("profile-header")
        .snapshotFramePrefix(identity == nil ? "placeholder-" : "")
        .padding(.horizontal, pageInset ? Spacing.page : 0)
        .padding(.top, pageInset ? Spacing.s16 : 0)
    }
}
