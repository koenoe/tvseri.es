/// What a failed answer says, by status (the server's `AppErrorSchema`).
public enum AppErrorCode: String, OpenEnum {
    /// 401: the account was deleted; sign out without a refresh.
    case accountGone = "AccountGone"
    /// 401: refresh the token and ask again.
    case unauthorized = "Unauthorized"
    /// 401: no good app token while the server enforces App Attest; get one
    /// and ask once more.
    case integrityRequired = "IntegrityRequired"
    /// 401 from the attest routes: the server won't take this key; make a new one.
    case integrityRefused = "IntegrityRefused"
    /// 426: the build is under the minimum.
    case upgradeRequired = "UpgradeRequired"
    /// 503: the token couldn't be checked; keep the session.
    case unavailable = "Unavailable"
    /// 404: no such series, season or episode.
    case notFound = "NotFound"
    /// 502: a read failed; keep the last answer.
    case failed = "Failed"
    /// 502: a write saved, then its answer's read failed; read again.
    case saved = "Saved"
    /// 400: the request body failed validation.
    case invalidRequest = "InvalidRequest"
    /// 400: Delete account's typed username did not match.
    case usernameMismatch = "UsernameMismatch"
    /// 409: Profile's new username is someone else's.
    case usernameTaken = "UsernameTaken"
    /// 400: a new passkey didn't check out, or its challenge was used or
    /// expired: start the add again.
    case passkeyNotVerified = "PasskeyNotVerified"
    /// 409: the passkey is on an account already.
    case passkeyAlreadyAdded = "PasskeyAlreadyAdded"
    /// 409: the account has its ten passkeys.
    case passkeyLimit = "PasskeyLimit"
    /// 403: adding a passkey wants a recent sign-in (ten minutes); sign in
    /// again, then add.
    case reauthRequired = "ReauthRequired"
    case unknown

    /// A 400, 403 or 409 the client tells apart (`APIError.refused`): its
    /// status alone is shared with other refusals (`PasskeyLimit` and
    /// `PasskeyAlreadyAdded` are both 409). Every other 400, 403 and 409
    /// stays a status (`unexpectedStatus`), as its callers read it.
    public var isRefusal: Bool {
        switch self {
        case .passkeyNotVerified, .passkeyAlreadyAdded, .passkeyLimit, .reauthRequired: true
        default: false
        }
    }
}
