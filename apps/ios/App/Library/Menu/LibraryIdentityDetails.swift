import Core
import SwiftUI

/// The rest of the identity, under the menu's pages after a rule, as Slack's
/// channel card lists its details under its navigation (owner, 11 Dec):
/// Member since, followers · following (a member's Follows you) and Watches
/// on. Quiet lines, never buttons: the menu's rows are the way anywhere.
/// They come only from the profile's own answer (`identity`), ghosts in
/// their boxes until it lands, so a shelf answering first never says
/// "0 followers"; a profile that failed keeps its ghosts still.
struct LibraryIdentityDetails: View {
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model

    var body: some View {
        let identity = session.identity
        let shown = identity ?? ProfileHeaderPlaceholder.identity(
            username: session.username,
            owner: session.isOwnProfile(model: model)
        )
        // 24 to the words themselves: their line box has 4 above them
        VStack(alignment: .leading, spacing: Spacing.s20) {
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 1)
                .accessibilityHidden(true)
                .recordsSnapshotFrame("library-identity-rule")
            VStack(alignment: .leading, spacing: Spacing.s12) {
                ProfileIdentityMetaLines(identity: shown)
                ProfileWatchesOnRow(
                    isOwner: shown.isOwner,
                    watchesOn: identity == nil ? shown.watchesOn : session.watchesOn,
                    watchesOnExtra: identity == nil ? shown.watchesOnExtra : session.watchesOnExtra
                )
                .recordsSnapshotFrame("identity-watches-on")
                // Its logos are taller than the lines above (owner, 19 Dec)
                .padding(.top, Spacing.s8)
            }
            .placeholderPage(identity == nil)
            .ghostPulse(identity == nil && session.overviewError == nil)
            .snapshotFramePrefix(identity == nil ? "placeholder-" : "")
        }
        .padding(.horizontal, Spacing.s12)
        .recordsSnapshotFrame("library-identity-details")
    }
}
