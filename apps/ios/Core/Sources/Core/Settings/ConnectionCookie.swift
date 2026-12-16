import Foundation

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
}
