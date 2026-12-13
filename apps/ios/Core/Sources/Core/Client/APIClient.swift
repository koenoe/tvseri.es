import Foundation

/// The app's one door: requests to `/api/app/*` with the build headers, the
/// app token App Attest earned (`x-app-token`) and the member's Bearer,
/// retried once with a renewed token after a 401.
public final class APIClient: Sendable {
    /// Who may read a route.
    public enum Access: Sendable {
        /// The member's own answers: a session is required.
        case member
        /// What anyone may read, like the website: the same answer for
        /// everyone, asked without a token so the CDN can keep it.
        case `public`
    }

    private let base: URL
    private let info: ClientInfo
    private let session: AuthSession
    private let transport: any HTTPTransport
    private let integrity: (any AppTokenProviding)?
    private let now: @Sendable () -> Date

    /// - Parameter integrity: App Attest's tokens; nil sends none (demo
    ///   builds, tests).
    public init(
        host: String,
        info: ClientInfo,
        session: AuthSession,
        transport: any HTTPTransport,
        integrity: (any AppTokenProviding)? = nil,
        now: @escaping @Sendable () -> Date = Date.init
    ) {
        guard let base = URL(string: "https://\(host)") else {
            preconditionFailure("Not a host: \(host)")
        }
        self.base = base
        self.info = info
        self.session = session
        self.transport = transport
        self.integrity = integrity
        self.now = now
    }

    /// - Parameters:
    ///   - query: the query string's names and values, encoded here.
    ///   - ifNoneMatch: the ETag of the stored answer; an unchanged answer
    ///     then comes back as a 304.
    public func get(_ path: String, query: KeyValuePairs<String, String> = [:], ifNoneMatch: String? = nil, access: Access = .member) async throws(APIError) -> APIResponse {
        let items = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        return try await get(path, queryItems: items, ifNoneMatch: ifNoneMatch, access: access)
    }

    public func get(_ path: String, queryItems: [URLQueryItem], ifNoneMatch: String? = nil, access: Access = .member) async throws(APIError) -> APIResponse {
        try await send(APIRequest(method: "GET", path: path, query: queryItems, ifNoneMatch: ifNoneMatch, access: access))
    }

    /// A `POST` without a body (e.g. following a member).
    public func post(_ path: String, query: KeyValuePairs<String, String> = [:]) async throws(APIError) -> APIResponse {
        let items = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        return try await send(APIRequest(method: "POST", path: path, query: items))
    }

    /// A `POST` with a JSON body (marking writes, list toggles, series prefs, bulk actions).
    /// `timeout` is for a write the server takes its time over (a link's
    /// test read): idle seconds before the request gives up.
    public func post<Body: Encodable>(
        _ path: String,
        query: KeyValuePairs<String, String> = [:],
        json body: Body,
        timeout: TimeInterval? = nil
    ) async throws(APIError) -> APIResponse {
        let items = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        let data = try Self.encode(body)
        return try await send(APIRequest(method: "POST", path: path, query: items, body: data, timeout: timeout))
    }

    /// A `PUT` with a JSON body (watch providers).
    public func put<Body: Encodable>(
        _ path: String,
        query: KeyValuePairs<String, String> = [:],
        json body: Body
    ) async throws(APIError) -> APIResponse {
        let items = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        let data = try Self.encode(body)
        return try await send(APIRequest(method: "PUT", path: path, query: items, body: data))
    }

    /// A `DELETE` without a body (e.g. unfollowing a member).
    public func delete(_ path: String, query: KeyValuePairs<String, String> = [:]) async throws(APIError) -> APIResponse {
        let items = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        return try await send(APIRequest(method: "DELETE", path: path, query: items))
    }

    /// A `DELETE` with a JSON body (the account's deletion).
    public func delete(_ path: String, json body: [String: String]) async throws(APIError) -> APIResponse {
        let data = try Self.encode(body)
        return try await send(APIRequest(method: "DELETE", path: path, body: data))
    }

    // MARK: Private

    private static func encode(_ body: some Encodable) throws(APIError) -> Data {
        do {
            return try JSONEncoder().encode(body)
        } catch {
            throw .unencodableBody
        }
    }

    /// Every request's one path: the Bearer, then one renewal after a 401.
    private func send(_ request: APIRequest) async throws(APIError) -> APIResponse {
        // A public answer is the same for everyone, and the CDN keeps only
        // answers to requests without a token: never send one.
        if request.access == .public {
            return try answer(await sendAttested(request, token: nil))
        }
        let token: String
        do {
            token = try await session.accessToken()
        } catch {
            throw APIError(error)
        }
        let first = try await sendAttested(request, token: token)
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
        let second = try await sendAttested(request, token: renewed)
        guard second.statusCode == 401 else {
            return try answer(second)
        }
        try await endIfAccountGone(second)
        throw .unauthorized
    }

    /// One request with the app token held now. A 401 `IntegrityRequired`
    /// (the server enforcing App Attest) gets a new app token and one more
    /// try, before the Bearer is ever doubted: it is never the session's
    /// fault, so it never spends a refresh.
    private func sendAttested(_ request: APIRequest, token: String?) async throws(APIError) -> Raw {
        let appToken = await integrity?.currentToken()
        let first = try await send(request, token: token, appToken: appToken)
        guard Self.isIntegrityRequired(first) else { return first }
        guard let renewed = await integrity?.renew(rejected: appToken) else {
            throw .integrityRequired
        }
        let second = try await send(request, token: token, appToken: renewed)
        guard !Self.isIntegrityRequired(second) else { throw .integrityRequired }
        return second
    }

    private static func isIntegrityRequired(_ raw: Raw) -> Bool {
        raw.statusCode == 401 && failure(in: raw)?.error == .integrityRequired
    }

    /// A failed answer's body, when it says which error it is.
    private static func failure(in raw: Raw) -> AppErrorBody? {
        try? JSONDecoder().decode(AppErrorBody.self, from: raw.body)
    }

    private struct APIRequest {
        var method: String
        var path: String
        var query: [URLQueryItem] = []
        var body: Data?
        var ifNoneMatch: String?
        var access: Access = .member
        var timeout: TimeInterval?
    }

    private struct Raw {
        let statusCode: Int
        let body: Data
        let response: HTTPURLResponse
    }

    /// `&`, `+` and `=` are legal in a query string but would split or change
    /// a value, so a value keeps only RFC 3986's unreserved characters.
    private func url(_ api: APIRequest) -> URL {
        let url = base.appending(path: api.path)
        guard !api.query.isEmpty, var components = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return url }
        components.percentEncodedQueryItems = api.query.map { item in
            URLQueryItem(name: item.name, value: item.value?.addingPercentEncoding(withAllowedCharacters: Self.unreserved))
        }
        return components.url ?? url
    }

    private static let unreserved = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")

    private func send(_ api: APIRequest, token: String?, appToken: String?) async throws(APIError) -> Raw {
        var request = URLRequest(url: url(api))
        request.httpMethod = api.method
        request.httpBody = api.body
        if let timeout = api.timeout { request.timeoutInterval = timeout }
        if api.body != nil {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        if let appToken {
            request.setValue(appToken, forHTTPHeaderField: "x-app-token")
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
        guard Self.failure(in: raw)?.error == .accountGone else { return }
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
        case 502 where Self.failure(in: raw)?.error == .saved:
            throw .savedUnread
        case 409 where Self.failure(in: raw)?.error == .syncRunning:
            throw .syncRunning
        case 429 where Self.failure(in: raw)?.error == .syncTooSoon:
            throw .syncTooSoon(retryAt: Self.failure(in: raw)?.retryAt.map(Date.init(epochMs:)))
        default:
            throw .unexpectedStatus(raw.statusCode)
        }
    }
}
