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
    var onSelectOverview: (() -> Void)? = nil
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model

    var body: some View {
        let identity = session.identity
        let shown = identity ?? ProfileHeaderPlaceholder.identity(
            username: session.username,
            owner: session.isOwnProfile(model: model)
        )
        ProfileHeaderView(
            identity: shown,
            watchesOn: identity == nil ? shown.watchesOn : session.watchesOn,
            watchesOnExtra: identity == nil ? shown.watchesOnExtra : session.watchesOnExtra,
            compact: compact,
            isTogglingFollow: session.isTogglingFollow,
            onToggleFollow: {
                Task { await session.pressFollow(model: model, toast: toast) }
            },
            onSelectCircle: onSelectCircle,
            onSelectOverview: onSelectOverview,
            onOpenSettings: onOpenSettings
        )
        .placeholderState(identity == nil)
        .recordsSnapshotFrame("profile-header")
        .snapshotFramePrefix(identity == nil ? "placeholder-" : "")
        .padding(.horizontal, Spacing.page)
        .padding(.top, Spacing.s16)
    }
}
