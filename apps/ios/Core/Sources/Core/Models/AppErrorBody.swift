/// The body of a failed `/api/app/*` answer.
public struct AppErrorBody: Decodable, Sendable, Equatable {
    public var error: AppErrorCode
    /// `SyncTooSoon`: when it may go again (epoch ms)
    public var retryAt: Double?
}
