/// How adding a passkey ended.
public enum PasskeyAddOutcome: Sendable, Equatable {
    /// The list with the new passkey in it.
    case added(Passkeys)
    /// The member closed the platform's sheet: no error.
    case cancelled
    /// The passkey is on an account already (this device's, or the server's 409).
    case alreadyAdded
    /// The account has its ten.
    case limit
    /// The passkey didn't check out, or its challenge ran out: start again.
    case notVerified
    /// The sign-in is too old to add one (ten minutes): sign in again, then add.
    case reauthRequired
    /// The session ended under it: ask to sign in.
    case signedOut
    case failed
}

/// How a fresh sign-in over the session ended (`AppModel.signInAgain`).
public enum ReauthOutcome: Sendable, Equatable {
    /// The same member, signed in just now: go on with what wanted it.
    case signedInAgain
    /// The member closed the sheet: nothing changed.
    case cancelled
    /// It didn't finish (offline, refused): the old session stands.
    case failed(SignInError)
    /// Another account signed in: the session ended, signed out.
    case otherAccount
}

/// How a rename or a remove ended.
public enum PasskeyChangeOutcome: Sendable, Equatable {
    /// The list as it is now.
    case changed(Passkeys)
    /// The passkey isn't there any more (removed elsewhere): read the list again.
    case gone
    case signedOut
    case failed
}

/// Why the platform made no passkey, other than the member closing its sheet.
public enum PasskeyPlatformFailure: Error, Sendable, Equatable {
    /// The device already holds one of the account's passkeys
    /// (`excludedCredentials` matched).
    case alreadyOnDevice
    case failed
}
