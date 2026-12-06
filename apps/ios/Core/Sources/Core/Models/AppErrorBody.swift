/// The body of a failed `/api/app/*` answer.
public struct AppErrorBody: Decodable, Sendable, Equatable {
    public var error: AppErrorCode
}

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
    /// 502: a read failed; keep the last answer.
    case failed = "Failed"
    case unknown
}
