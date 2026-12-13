import Foundation

/// OpenAuth at `auth.tvseri.es`: the sign-in's code exchange, the refresh
/// and the sign-out's revoke. Answers are read the way the web and the
/// dashboard read them (`createAuthServerFetch` in packages/utils): only a
/// JSON `invalid_grant` is a verdict; every other failure keeps the session.
public struct AuthServer: TokenRefreshing {
    /// The app's client at the auth server (`clientsFor` in apps/auth).
    public static let clientID = "ios"

    private let base: URL
    private let transport: any HTTPTransport

    public init(host: String, transport: any HTTPTransport) {
        guard let base = URL(string: "https://\(host)") else {
            preconditionFailure("Not a host: \(host)")
        }
        self.base = base
        self.transport = transport
    }

    public func refresh(_ refreshToken: String) async throws(RefreshFailure) -> TokenGrant {
        try await token(["grant_type": "refresh_token", "refresh_token": refreshToken])
    }

    /// Trades the code the sign-in's callback carried for the first pair,
    /// proving with the PKCE verifier that this app started the sign-in.
    public func exchange(code: String, verifier: String, redirectURI: URL) async throws(RefreshFailure) -> TokenGrant {
        try await token([
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": redirectURI.absoluteString,
            "client_id": Self.clientID,
            "code_verifier": verifier,
        ])
    }

    /// Trades a native Sign in with Apple for the first pair, through
    /// OpenAuth's client_credentials grant on the auth server's `apple_native`
    /// provider: Apple's identity token is the client's credential, checked
    /// against Apple's keys for this app, with the raw nonce whose hash it
    /// carries; the server trades the single-use code at Apple. `name` is
    /// Apple's first-sign-in name, sent only when there is one.
    public func exchangeApple(identityToken: String, authorizationCode: String, nonce: String, name: String?) async throws(RefreshFailure) -> TokenGrant {
        var fields = [
            "grant_type": "client_credentials",
            "provider": "apple_native",
            "client_id": Self.clientID,
            "client_secret": identityToken,
            "code": authorizationCode,
            "nonce": nonce,
        ]
        if let name, !name.isEmpty {
            fields["name"] = name
        }
        return try await token(fields)
    }

    /// A passkey sign-in's challenge (`POST /passkey/options`, WebAuthn's
    /// request options): single use, five minutes. Only `challenge` and
    /// `rpId` are read; `allowCredentials` is left out, as a passkey sign-in
    /// names no account first.
    public func passkeyOptions(timeout: TimeInterval = 10) async throws(RefreshFailure) -> PasskeyChallenge {
        struct Options: Decodable {
            let challenge: String
            let rpId: String
        }
        var request = URLRequest(url: base.appending(path: "passkey/options"), timeoutInterval: timeout)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data("{}".utf8)
        guard let (data, response) = try? await transport.send(request),
              (200..<300).contains(response.statusCode),
              let options = try? JSONDecoder().decode(Options.self, from: data),
              let challenge = Data(base64URLEncoded: options.challenge), !challenge.isEmpty,
              !options.rpId.isEmpty
        else { throw .unavailable }
        return PasskeyChallenge(challenge: challenge, relyingParty: options.rpId)
    }

    /// Trades a passkey's assertion for the first pair, through OpenAuth's
    /// client_credentials grant on the auth server's `passkey_native`
    /// provider: the signature is the client's credential, checked with the
    /// passkey's public key over the authenticator data and the client
    /// data, which carries the challenge `passkeyOptions()` handed out.
    public func exchangePasskey(_ assertion: PasskeyAssertion) async throws(RefreshFailure) -> TokenGrant {
        var fields = [
            "grant_type": "client_credentials",
            "provider": "passkey_native",
            "client_id": Self.clientID,
            "client_secret": assertion.signature.base64URLEncodedString(),
            "credential_id": assertion.credentialID.base64URLEncodedString(),
            "client_data_json": assertion.clientDataJSON.base64URLEncodedString(),
            "authenticator_data": assertion.authenticatorData.base64URLEncodedString(),
        ]
        if let userID = assertion.userID, !userID.isEmpty {
            fields["user_handle"] = userID.base64URLEncodedString()
        }
        return try await token(fields)
    }

    /// Revokes a refresh token (the patched issuer's `/revoke`, RFC 7009
    /// style), and with it the pairs it was rotated into. True once the
    /// server has answered for it: a 4xx other than 429 means the token is
    /// no longer one it takes, so there's nothing to send again.
    public func revoke(_ refreshToken: String) async -> Bool {
        guard let (_, response) = try? await post("revoke", ["token": refreshToken]) else { return false }
        let status = response.statusCode
        return (200..<300).contains(status) || ((400..<500).contains(status) && status != 429)
    }

    /// The URL that starts a sign-in in the browser (OpenAuth's `/authorize`):
    /// its start page, or with a `provider` that way in directly.
    public func authorizeURL(redirectURI: URL, state: String, challenge: String, provider: String? = nil) -> URL {
        let url = base.appending(path: "authorize").appending(queryItems: [
            URLQueryItem(name: "client_id", value: Self.clientID),
            URLQueryItem(name: "redirect_uri", value: redirectURI.absoluteString),
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "code_challenge", value: challenge),
        ])
        guard let provider else { return url }
        return url.appending(queryItems: [URLQueryItem(name: "provider", value: provider)])
    }

    // MARK: Private

    private func token(_ fields: [String: String]) async throws(RefreshFailure) -> TokenGrant {
        let data: Data
        let response: HTTPURLResponse
        do {
            (data, response) = try await post("token", fields)
        } catch {
            throw .unavailable
        }

        switch response.statusCode {
        case 200..<300:
            let decoder = JSONDecoder()
            decoder.keyDecodingStrategy = .convertFromSnakeCase
            guard let answer = try? decoder.decode(Answer.self, from: data) else {
                throw .unavailable
            }
            return TokenGrant(accessToken: answer.accessToken, refreshToken: answer.refreshToken, expiresIn: answer.expiresIn)
        case 400..<500 where response.statusCode != 429:
            let error = try? JSONDecoder().decode(ErrorAnswer.self, from: data)
            throw error?.error == "invalid_grant" ? .invalidGrant : .unavailable
        default:
            throw .unavailable
        }
    }

    private func post(_ path: String, _ fields: [String: String]) async throws -> (Data, HTTPURLResponse) {
        var request = URLRequest(url: base.appending(path: path), timeoutInterval: 10)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = Self.form(fields)
        return try await transport.send(request)
    }

    private struct Answer: Decodable {
        let accessToken: String
        let refreshToken: String
        let expiresIn: TimeInterval
    }

    private struct ErrorAnswer: Decodable {
        let error: String
    }

    private static func form(_ fields: [String: String]) -> Data {
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        let body = fields
            .sorted { $0.key < $1.key }
            .map { "\($0.key)=\($0.value.addingPercentEncoding(withAllowedCharacters: allowed) ?? "")" }
            .joined(separator: "&")
        return Data(body.utf8)
    }
}
