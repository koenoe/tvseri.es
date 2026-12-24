import Core
import CryptoKit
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
    /// Refresh tokens sent to `/revoke`.
    private(set) var revoked: [String] = []
    /// The sign-ins the browser started: code → (challenge, redirect URI).
    private var codes: [String: (challenge: String, redirectURI: String)] = [:]
    private var revokeFails = false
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
    private var onAPIPathHook: (@Sendable (String) async -> Void)?
    /// Passkey sign-in challenges handed out and not yet used.
    private var passkeyChallenges: Set<String> = []
    private var passkeyOptionsFail = false

    /// The passkey the auth server knows, as the platform names it.
    static let passkeyID = Data("tvseri.es passkey".utf8)

    /// The API requests for `path` so far, answered or not.
    func requests(to path: String) -> [URLRequest] {
        requests.filter { $0.url?.path() == path }
    }

    /// Their queries, in order.
    func queries(_ path: String) -> [String] {
        requests(to: path).map { $0.url?.query() ?? "" }
    }

    // MARK: Setup

    /// A signed-in pair the server knows: the access token is valid at the API.
    func issuePair(accessValid: Bool = true) -> (access: String, refresh: String) {
        serial += 1
        let pair = (access: "access-\(serial)", refresh: "refresh-\(serial)")
        if accessValid { validAccess.insert(pair.access) }
        liveRefresh.insert(pair.refresh)
        return pair
    }

    /// What the auth server's sign-in pages do once the member typed their
    /// code: remember the PKCE challenge and send the browser back to the
    /// redirect URI with a code and the request's state.
    func authorize(_ url: URL) throws -> URL {
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String? { items.first { $0.name == name }?.value }
        guard url.host() == Self.authHost, url.path() == "/authorize",
              value("client_id") == "ios", value("response_type") == "code",
              value("code_challenge_method") == "S256",
              let challenge = value("code_challenge"), let redirect = value("redirect_uri"),
              var callback = URLComponents(string: redirect)
        else { throw URLError(.badURL) }
        serial += 1
        let code = "code-\(serial)"
        codes[code] = (challenge, redirect)
        callback.queryItems = [URLQueryItem(name: "code", value: code), URLQueryItem(name: "state", value: value("state"))]
        guard let answer = callback.url else { throw URLError(.badURL) }
        return answer
    }

    /// `/revoke` answers 503 from now on (or 200 again with `false`).
    func failRevoke(_ fails: Bool = true) {
        revokeFails = fails
    }

    /// `/passkey/options` answers 503 from now on.
    func failPasskeyOptions() {
        passkeyOptionsFail = true
    }

    func answerToken(with answer: TokenAnswer) {
        tokenAnswer = answer
    }

    /// Replace the API's answer for every request (status, headers, body).
    func answerAPI(_ answer: @escaping @Sendable (URLRequest) -> (Int, [String: String], Data)) {
        apiFailure = nil
        apiAnswer = answer
    }

    /// The API's connection fails with `error` before any answer.
    func failAPI(with error: URLError) {
        apiFailure = error
    }

    func onAPIRequest(_ hook: @escaping @Sendable () async -> Void) {
        onAPIRequest = hook
    }

    func onAPIPath(_ hook: @escaping @Sendable (String) async -> Void) {
        onAPIPathHook = hook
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
        if url.host() == Self.authHost, url.path() == "/passkey/options" {
            return passkeyOptions(url: url)
        }
        if url.host() == Self.authHost, url.path() == "/revoke" {
            revoked.append(Self.form(request.httpBody)["token"] ?? "")
            return Self.raw("", status: revokeFails ? 503 : 200, url: url)
        }
        return try await api(request)
    }

    // MARK: Auth server

    private func token(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        tokenCalls += 1
        if let gate = gates[.token] { await gate.arrive() }
        let form = Self.form(request.httpBody)
        let url = try Self.url(of: request)
        if form["grant_type"] == "authorization_code", tokenAnswer == .issue {
            return exchange(form, url: url)
        }
        if form["grant_type"] == "client_credentials", tokenAnswer == .issue {
            return form["provider"] == "passkey_native" ? exchangePasskey(form, url: url) : exchangeApple(form, url: url)
        }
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

    /// OpenAuth's code exchange: the code once, for the client and redirect
    /// it was issued to, with the verifier whose S256 is the challenge.
    private func exchange(_ form: [String: String], url: URL) -> (Data, HTTPURLResponse) {
        guard let code = form["code"], let issued = codes.removeValue(forKey: code),
              form["client_id"] == "ios", form["redirect_uri"] == issued.redirectURI,
              let verifier = form["code_verifier"], Self.s256(verifier) == issued.challenge
        else {
            return Self.json(["error": "invalid_grant"], status: 400, url: url)
        }
        return Self.grant(issuePair(), url: url)
    }

    /// The identity token Apple hands the app in these tests: it carries the
    /// hashed nonce the app gave Apple, as a real one's `nonce` claim does.
    static func appleIdentityToken(nonce hashed: String) -> String {
        "apple-identity.\(hashed)"
    }

    /// The auth server's native Apple exchange (OpenAuth's client_credentials
    /// grant): the app's client, Apple's identity token as its secret, and the
    /// raw nonce whose SHA-256 the token carries.
    private func exchangeApple(_ form: [String: String], url: URL) -> (Data, HTTPURLResponse) {
        guard form["provider"] == "apple_native", form["client_id"] == "ios",
              let token = form["client_secret"], let nonce = form["nonce"],
              token == Self.appleIdentityToken(nonce: Self.hex(SHA256.hash(data: Data(nonce.utf8)))),
              form["code"]?.isEmpty == false
        else {
            return Self.json(["error": "invalid_grant"], status: 400, url: url)
        }
        return Self.grant(issuePair(), url: url)
    }

    /// The auth server's passkey sign-in options: WebAuthn's request options,
    /// a fresh single-use challenge, and no `allowCredentials` (a passkey
    /// sign-in names no account first).
    private func passkeyOptions(url: URL) -> (Data, HTTPURLResponse) {
        guard !passkeyOptionsFail else { return Self.json(["error": "temporarily_unavailable"], status: 503, url: url) }
        serial += 1
        let challenge = Data(SHA256.hash(data: Data("challenge-\(serial)".utf8))).base64URLEncodedString()
        passkeyChallenges.insert(challenge)
        let body = #"{"challenge":"\#(challenge)","rpId":"tvseri.es","timeout":300000,"userVerification":"preferred"}"#
        return Self.raw(body, status: 200, url: url)
    }

    /// The auth server's native passkey exchange: the app's client, the
    /// signature as its secret, a passkey it knows, and client data signing
    /// a challenge it handed out and hasn't seen back yet.
    private func exchangePasskey(_ form: [String: String], url: URL) -> (Data, HTTPURLResponse) {
        struct ClientData: Decodable { let type: String; let challenge: String }
        guard form["client_id"] == "ios",
              form["credential_id"] == Self.passkeyID.base64URLEncodedString(),
              form["client_secret"]?.isEmpty == false,
              form["authenticator_data"]?.isEmpty == false,
              let json = form["client_data_json"].flatMap({ Data(base64URLEncoded: $0) }),
              let client = try? JSONDecoder().decode(ClientData.self, from: json),
              client.type == "webauthn.get",
              passkeyChallenges.remove(client.challenge) != nil
        else {
            return Self.json(["error": "invalid_grant"], status: 400, url: url)
        }
        return Self.grant(issuePair(), url: url)
    }

    private static func hex(_ digest: SHA256.Digest) -> String {
        digest.map { String(format: "%02x", $0) }.joined()
    }

    private static func s256(_ verifier: String) -> String {
        Data(SHA256.hash(data: Data(verifier.utf8))).base64EncodedString()
            .replacing("+", with: "-").replacing("/", with: "_").replacing("=", with: "")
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
            .replacing("Bearer ", with: "")
        apiCalls.append(bearer)
        if let apiFailure { throw apiFailure }
        if let onAPIRequest { await onAPIRequest() }
        let url = try Self.url(of: request)
        if let onAPIPathHook { await onAPIPathHook(url.path()) }
        // A read without a token is anonymous, as the server's public routes.
        if request.value(forHTTPHeaderField: "Authorization") == nil, let apiAnswer {
            let (status, headers, body) = apiAnswer(request)
            return (body, HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!)
        }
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

    static func form(_ body: Data?) -> [String: String] {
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
