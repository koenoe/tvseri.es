import Core
import Foundation

/// The auth server and the API in one process, behind `HTTPTransport`.
///
/// The auth half rotates refresh tokens like OpenAuth: a used refresh token
/// answers `invalid_grant`, except inside the reuse window, where it answers
/// the successor it was already rotated into.
actor FakeServer: HTTPTransport {
    enum TokenAnswer: Sendable {
        case issue
        case invalidGrant
        case json500
        case html502
        case rateLimited
        case malformed
        case incomplete
        case otherClientError
        case network
        case timeout
        /// Rotates on the server, then drops the connection before the answer arrives.
        case rotateThenDrop
    }

    static let authHost = "auth.test"
    static let apiHost = "api.test"

    private(set) var tokenCalls = 0
    private(set) var apiCalls: [String] = []
    private(set) var requests: [URLRequest] = []
    private var tokenAnswer: TokenAnswer = .issue
    private var serial = 0
    private var validAccess: Set<String> = []
    /// Refresh token → the pair it was rotated into.
    private var rotated: [String: (access: String, refresh: String)] = [:]
    private var liveRefresh: Set<String> = []
    private var apiAnswer: (@Sendable (URLRequest) -> (Int, [String: String], Data))?
    private var gates: [Gate.Kind: Gate] = [:]
    private var apiFailure: URLError?
    /// Runs as the API receives a request, before it answers.
    private var onAPIRequest: (@Sendable () async -> Void)?

    // MARK: Setup

    /// A signed-in pair the server knows: the access token is valid at the API.
    func issuePair(accessValid: Bool = true) -> (access: String, refresh: String) {
        serial += 1
        let pair = (access: "access-\(serial)", refresh: "refresh-\(serial)")
        if accessValid { validAccess.insert(pair.access) }
        liveRefresh.insert(pair.refresh)
        return pair
    }

    /// The API stops accepting this access token (as if it were revoked).
    func refuse(_ access: String) {
        validAccess.remove(access)
    }

    func answerToken(with answer: TokenAnswer) {
        tokenAnswer = answer
    }

    /// Replace the API's answer for every request (status, headers, body).
    func answerAPI(_ answer: @escaping @Sendable (URLRequest) -> (Int, [String: String], Data)) {
        apiAnswer = answer
    }

    /// The API's connection fails with `error` before any answer.
    func failAPI(with error: URLError) {
        apiFailure = error
    }

    func onAPIRequest(_ hook: @escaping @Sendable () async -> Void) {
        onAPIRequest = hook
    }

    /// Hold answers of one kind until `count` requests of that kind are waiting,
    /// or until `timeout` passes. A client that doesn't share work then shows
    /// it in the call count, whatever the scheduling.
    func hold(_ kind: Gate.Kind, until count: Int, timeout: Duration = .milliseconds(300)) {
        gates[kind] = Gate(count: count, timeout: timeout)
    }

    // MARK: HTTPTransport

    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        requests.append(request)
        let url = try Self.url(of: request)
        if url.host() == Self.authHost, url.path() == "/token" {
            return try await token(request)
        }
        return try await api(request)
    }

    // MARK: Auth server

    private func token(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        tokenCalls += 1
        if let gate = gates[.token] { await gate.arrive() }
        let form = Self.form(request.httpBody)
        let url = try Self.url(of: request)
        switch tokenAnswer {
        case .issue:
            return rotate(form["refresh_token"] ?? "", url: url)
        case .rotateThenDrop:
            _ = rotate(form["refresh_token"] ?? "", url: url)
            tokenAnswer = .issue
            throw URLError(.networkConnectionLost)
        case .invalidGrant:
            return Self.json(["error": "invalid_grant"], status: 400, url: url)
        case .json500:
            return Self.json(["error": "server_error"], status: 500, url: url)
        case .html502:
            return Self.raw("<html>Bad gateway</html>", status: 502, url: url)
        case .rateLimited:
            return Self.raw("", status: 429, url: url)
        case .malformed:
            return Self.raw("not json", status: 200, url: url)
        case .incomplete:
            return Self.json(["access_token": "only-access"], status: 200, url: url)
        case .otherClientError:
            return Self.json(["error": "invalid_client"], status: 400, url: url)
        case .network:
            throw URLError(.notConnectedToInternet)
        case .timeout:
            throw URLError(.timedOut)
        }
    }

    private func rotate(_ refresh: String, url: URL) -> (Data, HTTPURLResponse) {
        if let successor = rotated[refresh] {
            // Inside the reuse window: the same successor again.
            return Self.grant(successor, url: url)
        }
        guard liveRefresh.contains(refresh) else {
            return Self.json(["error": "invalid_grant"], status: 400, url: url)
        }
        serial += 1
        let successor = (access: "access-\(serial)", refresh: "refresh-\(serial)")
        validAccess.insert(successor.access)
        liveRefresh.remove(refresh)
        liveRefresh.insert(successor.refresh)
        rotated[refresh] = successor
        return Self.grant(successor, url: url)
    }

    // MARK: API

    private func api(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let bearer = (request.value(forHTTPHeaderField: "Authorization") ?? "")
            .replacingOccurrences(of: "Bearer ", with: "")
        apiCalls.append(bearer)
        if let apiFailure { throw apiFailure }
        if let onAPIRequest { await onAPIRequest() }
        let url = try Self.url(of: request)
        guard validAccess.contains(bearer) else {
            if let gate = gates[.unauthorized] { await gate.arrive() }
            return Self.raw("", status: 401, url: url)
        }
        if let apiAnswer {
            let (status, headers, body) = apiAnswer(request)
            return (body, HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!)
        }
        return Self.json(["ok": "true"], status: 200, url: url)
    }

    // MARK: Helpers

    private static func url(of request: URLRequest) throws -> URL {
        guard let url = request.url else { throw URLError(.badURL) }
        return url
    }

    private static func form(_ body: Data?) -> [String: String] {
        guard let body, let string = String(data: body, encoding: .utf8) else { return [:] }
        var components = URLComponents()
        components.percentEncodedQuery = string
        return Dictionary(
            (components.queryItems ?? []).map { ($0.name, $0.value ?? "") },
            uniquingKeysWith: { _, last in last }
        )
    }

    private static func grant(_ pair: (access: String, refresh: String), url: URL) -> (Data, HTTPURLResponse) {
        let body = #"{"access_token":"\#(pair.access)","refresh_token":"\#(pair.refresh)","expires_in":86400}"#
        return raw(body, status: 200, url: url)
    }

    private static func json(_ object: [String: String], status: Int, url: URL) -> (Data, HTTPURLResponse) {
        let data = try! JSONEncoder().encode(object)
        return (data, HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "application/json"])!)
    }

    private static func raw(_ body: String, status: Int, url: URL) -> (Data, HTTPURLResponse) {
        (Data(body.utf8), HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: [:])!)
    }
}

/// Holds callers until `count` have arrived or `timeout` passes, then lets
/// them all through.
actor Gate {
    enum Kind: Sendable { case token, unauthorized }

    private let count: Int
    private let timeout: Duration
    private var waiting: [CheckedContinuation<Void, Never>] = []
    private var open = false

    init(count: Int, timeout: Duration) {
        self.count = count
        self.timeout = timeout
    }

    func arrive() async {
        if open { return }
        if waiting.isEmpty {
            let timeout = timeout
            Task { [weak self] in
                try? await Task.sleep(for: timeout)
                await self?.release()
            }
        }
        await withCheckedContinuation { continuation in
            waiting.append(continuation)
            if waiting.count >= count { release() }
        }
    }

    private func release() {
        open = true
        let all = waiting
        waiting.removeAll()
        all.forEach { $0.resume() }
    }
}
