/// Settings' Profile form: what is typed against what is saved, as the
/// web's `ProfileEditor`.
public struct ProfileDraft: Equatable, Sendable {
    public private(set) var savedName: String
    public private(set) var savedUsername: String
    public var name: String
    public var username: String

    public init(name: String, username: String) {
        savedName = name
        savedUsername = username
        self.name = name
        self.username = username
    }

    public var isDirty: Bool { name != savedName || username != savedUsername }

    /// `hint` is the server's for the current draft; nil while it's asked.
    /// Unasked, a changed form may still save: the server checks the
    /// username again on Save, as the web's form leaves it to.
    public func canSave(hint: UsernameCheck?) -> Bool {
        isDirty && (hint?.canSave ?? true)
    }

    /// The hint the form knows without asking (the web's `usernameHint`):
    /// the saved username's ("Your profile is at …"), or "… is taken" for
    /// one a save was refused (`taken`, the web's `markTaken`); nil while
    /// the server's is wanted.
    public func localHint(taken: Set<String>) -> UsernameCheck? {
        let url = "tvseri.es/u/\(username)"
        if username == savedUsername {
            return UsernameCheck(canSave: true, message: "Your profile is at \(url)", tone: .neutral)
        }
        if taken.contains(username) {
            return UsernameCheck(canSave: false, message: "\(url) is taken", tone: .bad)
        }
        return nil
    }

    public mutating func revert() {
        name = savedName
        username = savedUsername
    }

    /// The server kept these: they become what the form compares against.
    public mutating func saved(name: String, username: String) {
        savedName = name
        savedUsername = username
        self.name = name
        self.username = username
    }
}
