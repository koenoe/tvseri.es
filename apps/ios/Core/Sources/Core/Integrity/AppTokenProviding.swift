/// Where `APIClient` gets the app token it sends as `x-app-token`.
public protocol AppTokenProviding: Sendable {
    /// The token to send now, never waiting; nil when there is none.
    func currentToken() async -> String?
    /// A new token after the server answered 401 `IntegrityRequired` to
    /// `rejected` (nil: the request carried none); nil when none can be had.
    func renew(rejected: String?) async -> String?
}
