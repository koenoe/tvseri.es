import Core
import SwiftUI

/// The profile header before its first answer (the web's
/// `FullIdentitySkeleton` and `CompactIdentitySkeleton`): the real header
/// on a placeholder identity, redacted with one pulse, its action a flat
/// ghost, so the loaded header lands in the same boxes. The handle is sized
/// by the profile's own username.
struct ProfileHeaderPlaceholder: View {
    let username: String
    var compact = false

    @Environment(AppModel.self) private var model

    var body: some View {
        let own = model.me?.username.caseInsensitiveCompare(username) == .orderedSame
        let identity = Self.identity(username: username, owner: own)
        ProfileHeaderView(
            identity: identity,
            watchesOn: identity.watchesOn,
            watchesOnExtra: identity.watchesOnExtra,
            compact: compact,
            isTogglingFollow: false
        )
        .placeholderState()
        .recordsSnapshotFrame("profile-header")
    }

    /// The placeholder identity under the profile's own username.
    static func identity(username: String, owner: Bool) -> ProfileIdentity {
        var identity = ProfileOverview.placeholder(owner: owner).identity
        identity.username = username
        return identity
    }
}
