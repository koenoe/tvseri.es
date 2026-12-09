/// What a failed answer says, by status (the server's `AppErrorSchema`).
public enum AppErrorCode: String, OpenEnum {
    /// 401: the account was deleted; sign out without a refresh.
    case accountGone = "AccountGone"
    /// 401: refresh the token and ask again.
    case unauthorized = "Unauthorized"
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
    case unknown
}
