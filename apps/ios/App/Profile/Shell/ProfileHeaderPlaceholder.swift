import Core

/// The profile header's identity before the profile answers (the web's
/// `FullIdentitySkeleton` and `CompactIdentitySkeleton`): the real header
/// draws it redacted with one pulse (`ProfileSessionHeader`), so the
/// loaded header lands in the same boxes. The handle is sized by the
/// profile's own username.
enum ProfileHeaderPlaceholder {
    /// The placeholder identity under the profile's own username.
    static func identity(username: String, owner: Bool) -> ProfileIdentity {
        var identity = ProfileOverview.placeholder(owner: owner).identity
        identity.username = username
        return identity
    }
}
