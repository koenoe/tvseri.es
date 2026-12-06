import Foundation

/// The app's one door: requests to `/api/app/*` with the build headers and
/// the member's Bearer, retried once with a renewed token after a 401.
public final class APIClient: Sendable {
    /// Who may read a route.
    public enum Access: Sendable {
        /// The member's own answers: a session is required.
        case member
        /// What anyone may read, like the website: the Bearer when a session
        /// is kept (so the answer carries the member's marks), none otherwise.
        case `public`
    }

    private let base: URL
    private let info: ClientInfo
    private let session: AuthSession
    private let transport: any HTTPTransport
    private let now: @Sendable () -> Date

    public init(
        host: String,
        info: ClientInfo,
        session: AuthSession,
        transport: any HTTPTransport,
        now: @escaping @Sendable () -> Date = Date.init
    ) {
        guard let base = URL(string: "https://\(host)") else {
            preconditionFailure("Not a host: \(host)")
        }
        self.base = base
        self.info = info
        self.session = session
        self.transport = transport
        self.now = now
    }

    /// - Parameter ifNoneMatch: the ETag of the stored answer; an unchanged
    ///   answer then comes back as a 304.
    public func get(_ path: String, ifNoneMatch: String? = nil, access: Access = .member) async throws(APIError) -> APIResponse {
        try await send(APIRequest(method: "GET", path: path, ifNoneMatch: ifNoneMatch, access: access))
    }

    /// A `DELETE` with a JSON body (the account's deletion).
    public func delete(_ path: String, json body: [String: String]) async throws(APIError) -> APIResponse {
        let data = (try? JSONEncoder().encode(body)) ?? Data()
        return try await send(APIRequest(method: "DELETE", path: path, body: data))
    }

    // MARK: Private

    /// Every request's one path: the Bearer, then one renewal after a 401.
    private func send(_ request: APIRequest) async throws(APIError) -> APIResponse {
        let token: String
        do {
            token = try await session.accessToken()
        } catch {
            guard request.access == .public else { throw APIError(error) }
            // No session, or none the auth server would renew now: a public
            // read still answers, as it does for a visitor.
            return try answer(await send(request, token: nil))
        }
        let first = try await send(request, token: token)
        guard first.statusCode == 401 else {
            return try answer(first)
        }
        try await endIfAccountGone(first)

        let renewed: String
        do {
            renewed = try await session.renew(rejected: token)
        } catch {
            throw APIError(error)
        }
        let second = try await send(request, token: renewed)
        guard second.statusCode == 401 else {
            return try answer(second)
        }
        try await endIfAccountGone(second)
        throw .unauthorized
    }

    private struct APIRequest {
        var method: String
        var path: String
        var body: Data?
        var ifNoneMatch: String?
        var access: Access = .member
    }

    private struct Raw {
        let statusCode: Int
        let body: Data
        let response: HTTPURLResponse
    }

    private func send(_ api: APIRequest, token: String?) async throws(APIError) -> Raw {
        var request = URLRequest(url: base.appending(path: api.path))
        request.httpMethod = api.method
        request.httpBody = api.body
        if api.body != nil {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        request.setValue(info.platform, forHTTPHeaderField: "x-client-platform")
        request.setValue(info.version, forHTTPHeaderField: "x-client-version")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let ifNoneMatch = api.ifNoneMatch {
            request.setValue(ifNoneMatch, forHTTPHeaderField: "If-None-Match")
        }
        do {
            let (data, response) = try await transport.send(request)
            return Raw(statusCode: response.statusCode, body: data, response: response)
        } catch let error as URLError {
            throw .transport(error.code)
        } catch {
            throw .transport(.unknown)
        }
    }

    /// A 401 `AccountGone` is the API's word that the account was deleted:
    /// the session ends, with no refresh.
    private func endIfAccountGone(_ raw: Raw) async throws(APIError) {
        guard (try? JSONDecoder().decode(AppErrorBody.self, from: raw.body))?.error == .accountGone else { return }
        await session.accountGone()
        throw .signedOut
    }

    private func answer(_ raw: Raw) throws(APIError) -> APIResponse {
        switch raw.statusCode {
        case 200..<300, 304:
            return APIResponse(
                status: raw.statusCode,
                body: raw.statusCode == 304 ? Data() : raw.body,
                etag: raw.response.value(forHTTPHeaderField: "ETag")
            )
        case 404:
            throw .notFound
        case 426:
            throw .upgradeRequired
        case 503:
            throw .serviceUnavailable(retryAfter: RetryAfter.parse(raw.response.value(forHTTPHeaderField: "Retry-After"), now: now()))
        default:
            throw .unexpectedStatus(raw.statusCode)
        }
    }
}
