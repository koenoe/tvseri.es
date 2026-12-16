import Foundation

/// `POST /api/app/me/connections/link-code`: a code for one service, never
/// shown, and what the app's sign-in needs: the page to open, how the web
/// view presents itself there, which cookie means signed in, and its words.
public struct ConnectionLinkCode: Decodable, Sendable, Equatable {
    public struct SignIn: Decodable, Sendable, Equatable {
        public struct Words: Decodable, Sendable, Equatable {
            public let done: String
            public let hint: String
            public let linking: String
            public let notSignedIn: String
            public let title: String
            public let unreachable: String
        }

        /// The session's cookies sit on this domain or a subdomain of it
        public let cookieDomain: String
        /// The cookie whose presence means signed in
        public let sessionCookie: String
        public let url: URL
        /// The web view's user agent: the sync reads as the same browser
        public let userAgent: String
        public let words: Words
    }

    public let code: String
    /// Epoch ms; past it the server refuses the code
    public let expiresAt: Double
    public let signIn: SignIn

    public func hasExpired(at now: Date) -> Bool {
        now.timeIntervalSince1970 * 1000 >= expiresAt
    }
}

/// A cookie of the web view's jar, as the link sends it (`ConnectionCookieSchema`).
public struct ConnectionCookie: Encodable, Sendable, Equatable {
    public let domain: String
    public let expiresDate: Double?
    public let httpOnly: Bool
    public let name: String
    public let path: String
    public let sameSite: String?
    public let secure: Bool
    public let value: String

    public init(domain: String, expiresDate: Double?, httpOnly: Bool, name: String, path: String, sameSite: String?, secure: Bool, value: String) {
        self.domain = domain
        self.expiresDate = expiresDate
        self.httpOnly = httpOnly
        self.name = name
        self.path = path
        self.sameSite = sameSite
        self.secure = secure
        self.value = value
    }

    // Every key, `null` included, as the strict schema wants them
    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(domain, forKey: .domain)
        try container.encode(expiresDate, forKey: .expiresDate)
        try container.encode(httpOnly, forKey: .httpOnly)
        try container.encode(name, forKey: .name)
        try container.encode(path, forKey: .path)
        try container.encode(sameSite, forKey: .sameSite)
        try container.encode(secure, forKey: .secure)
        try container.encode(value, forKey: .value)
    }

    private enum CodingKeys: String, CodingKey {
        case domain, expiresDate, httpOnly, name, path, sameSite, secure, value
    }

    /// The service's own cookies out of a whole jar, when its session cookie
    /// is among them; nil while the member isn't signed in. Nothing of
    /// another site ever leaves the device.
    public static func session(of jar: [ConnectionCookie], domain: String, sessionCookie: String) -> [ConnectionCookie]? {
        let own = jar.filter { cookie in
            let host = cookie.domain.trimmingPrefix(".").lowercased()
            return host == domain || host.hasSuffix("." + domain)
        }
        return own.contains { $0.name == sessionCookie && !$0.value.isEmpty } ? own : nil
    }
}

/// The link's verdict (`POST …/:service/link`). A refusal is an answer, not
/// a failed request: `notice` says why.
public struct ConnectionLinkReply: Decodable, Sendable, Equatable {
    public let notice: String?
    public let ok: Bool
    /// The profile the session was on, where the service has them
    public let profile: String?
    /// The code can't link again: a new one is minted before the next Done
    public let spent: Bool
}
