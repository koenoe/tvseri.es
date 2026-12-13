import Foundation

/// `POST /api/app/me/connections/link-code`: a code for this service, and
/// what the app needs to hand a session over with it: the page to open for
/// the member, and where their session is read once they signed in. The
/// extension reads the same from its own table (`CONNECTION_SIGN_IN`, which
/// a test keeps in step).
public struct ConnectionLinkCode: Decodable, Sendable, Equatable {
    /// How a client renews a storage sign-in from inside the service's page
    public struct Renewal: Codable, Sendable, Equatable {
        public var clientKey: String
        public var headers: [String: String]
        public var url: String
    }

    /// A sign-in the site keeps in its own storage, not in cookies
    public struct Storage: Codable, Sendable, Equatable {
        public var clientId: String
        public var origin: String
        public var renewal: Renewal
    }

    /// Where the session is read: the service's cookies on a domain (the
    /// cookie named `session` means signed in), or the site's storage
    public enum Reading: Decodable, Sendable, Equatable {
        case cookies(domain: String, session: String)
        case storage(Storage)
    }

    public struct SignIn: Decodable, Sendable, Equatable {
        public var reading: Reading
        /// The page the member signs in on, over https
        public var url: URL

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            let address = try c.decode(String.self, forKey: .url)
            guard let url = URL(string: address), url.scheme?.lowercased() == "https" else {
                throw DecodingError.dataCorruptedError(
                    forKey: CodingKeys.url,
                    in: c,
                    debugDescription: "Not an https page"
                )
            }
            self.url = url
            if let domain = try c.decodeIfPresent(String.self, forKey: .cookieDomain),
               let session = try c.decodeIfPresent(String.self, forKey: .sessionCookie) {
                reading = .cookies(domain: domain, session: session)
            } else if let storage = try c.decodeIfPresent(Storage.self, forKey: .storage) {
                reading = .storage(storage)
            } else {
                throw DecodingError.dataCorrupted(
                    DecodingError.Context(
                        codingPath: decoder.codingPath,
                        debugDescription: "Neither cookies nor storage to read"
                    )
                )
            }
        }

        private enum CodingKeys: String, CodingKey {
            case url, cookieDomain, sessionCookie, storage
        }
    }

    public var code: String
    /// Epoch ms: the code's life is five minutes
    public var expiresAt: Double
    public var signIn: SignIn
}

/// One cookie of a web view's jar, in the API's link schema's fields (the
/// extension's `cookieForApi`).
public struct ConnectionCookie: Encodable, Sendable, Equatable {
    public var domain: String
    /// Seconds since the epoch, as Chrome's `expirationDate`; nil for a session cookie
    public var expiresDate: Double?
    public var httpOnly: Bool
    public var name: String
    public var path: String
    /// "lax", "strict", "no_restriction"; nil when unset
    public var sameSite: String?
    public var secure: Bool
    public var value: String

    public init(
        domain: String,
        expiresDate: Double?,
        httpOnly: Bool,
        name: String,
        path: String,
        sameSite: String?,
        secure: Bool,
        value: String
    ) {
        self.domain = domain
        self.expiresDate = expiresDate
        self.httpOnly = httpOnly
        self.name = name
        self.path = path
        self.sameSite = sameSite
        self.secure = secure
        self.value = value
    }

    /// A cookie of the app's web view.
    public init(_ cookie: HTTPCookie) {
        domain = cookie.domain
        expiresDate = cookie.expiresDate.map(\.timeIntervalSince1970)
        httpOnly = cookie.isHTTPOnly
        name = cookie.name
        path = cookie.path
        sameSite = Self.sameSite(cookie.sameSitePolicy?.rawValue)
        secure = cookie.isSecure
        value = cookie.value
    }

    /// Chrome's names for the policy WebKit reports ("none" there is
    /// `no_restriction`; anything else, or none, is unset)
    private static func sameSite(_ policy: String?) -> String? {
        switch policy?.lowercased() {
        case "lax": "lax"
        case "strict": "strict"
        case "none": "no_restriction"
        default: nil
        }
    }
}

/// A session the site keeps in its storage (`ConnectionStorageSchema`): the
/// access token and what the site said of the session. The refresh token
/// never leaves the page.
public struct ConnectionStorage: Encodable, Decodable, Sendable, Equatable {
    public var accessToken: String
    /// The catalogue's market; nil when unsaid
    public var country: String?
    public var kids: Bool
    public var profileId: String

    public init(accessToken: String, country: String?, kids: Bool, profileId: String) {
        self.accessToken = accessToken
        self.country = country
        self.kids = kids
        self.profileId = profileId
    }
}

/// The link's answer (`POST …/link`). A refusal is a verdict, not a failed
/// request: `notice` says why, in the server's words.
public enum ConnectionLinkReply: Decodable, Sendable, Equatable {
    /// Linked; the profile the session was on, where the service has them
    case linked(profile: String?)
    case refused(ConnectionLinkRefusal)

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if try c.decode(Bool.self, forKey: .ok) {
            self = .linked(profile: try c.decodeIfPresent(String.self, forKey: .profile))
        } else {
            self = .refused(try ConnectionLinkRefusal(from: decoder))
        }
    }

    private enum CodingKeys: String, CodingKey {
        case ok, profile
    }
}

public struct ConnectionLinkRefusal: Decodable, Sendable, Equatable {
    public enum Reason: String, OpenEnum, Sendable {
        /// The link ran out: a new code starts over
        case badCode = "bad-code"
        case profileChanged = "profile-changed"
        case rateLimited = "rate-limited"
        case signedOut = "signed-out"
        case testReadFailed = "test-read-failed"
        case unavailable
        case unknown
    }

    /// The server's reason; `unknown` for one this build doesn't know, said by its notice all the same
    public var reason: Reason
    public var notice: String

    public init(reason: Reason, notice: String) {
        self.reason = reason
        self.notice = notice
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        reason = try c.decodeIfPresent(Reason.self, forKey: .reason) ?? .unknown
        notice = try c.decode(String.self, forKey: .notice)
    }

    private enum CodingKeys: String, CodingKey {
        case reason, notice
    }
}

/// `POST …/sync`: the run the API started, or the one already going
public struct ConnectionSyncReply: Decodable, Sendable, Equatable {
    public enum State: String, OpenEnum, Sendable {
        case queued, running, unknown
    }

    public var state: State

    public init(state: State) {
        self.state = state
    }
}

/// `DELETE …/connections/:service?remove=services`: the place the service
/// left the member's list (for Undo); nil when it stayed in it
public struct ConnectionDisconnected: Decodable, Sendable, Equatable {
    public var removedAt: Int?

    public init(removedAt: Int?) {
        self.removedAt = removedAt
    }

    /// A disconnect with no body to read: the service stayed in the list
    public static let kept = ConnectionDisconnected(removedAt: nil)
}

/// Why a storage sign-in couldn't be read from the site's page, as the
/// extension's `renewDisneySignIn` says
public enum StorageFailure: String, Decodable, Sendable, Equatable {
    /// Still on the profile picker
    case noProfile = "no-profile"
    /// Nothing stored, or the service refused it
    case signedOut = "signed-out"
    case siteNotLoaded = "site-not-loaded"
    case testReadFailed = "test-read-failed"
}

/// What reading a storage sign-in in its page gave
public enum StorageRead: Decodable, Sendable, Equatable {
    case access(ConnectionStorage)
    case failed(StorageFailure)

    /// The page's answer to `ConnectionPage.renewalScript`, as JSON
    public init(json: String) throws {
        self = try JSONDecoder().decode(StorageRead.self, from: Data(json.utf8))
    }

    private enum CodingKeys: String, CodingKey {
        case access, reason
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        if let access = try c.decodeIfPresent(ConnectionStorage.self, forKey: .access) {
            self = .access(access)
        } else {
            self = .failed(try c.decode(StorageFailure.self, forKey: .reason))
        }
    }
}

/// The rules of handing a web view's session over.
public enum ConnectionSession {
    /// The service's own cookies of a jar, once its session cookie is among
    /// them; nil until then. A cookie counts on the domain itself or a
    /// subdomain of it, as Chrome reads that domain (the server keeps to the
    /// same rule: whatever else the page collected never leaves the device).
    public static func cookies(
        _ jar: [ConnectionCookie],
        domain root: String,
        session: String,
    ) -> [ConnectionCookie]? {
        let target = root.lowercased()
        let own = jar.filter { cookie in
            let domain = cookie.domain.trimmingCharacters(in: CharacterSet(charactersIn: ".")).lowercased()
            return domain == target || domain.hasSuffix("." + target)
        }
        return own.contains { $0.name == session } ? own : nil
    }

    /// How long to wait before the status is read again, `elapsed` after a
    /// sync was asked for (the web's `pollDelay`): most end within a minute,
    /// so often then, every 30 seconds after.
    public static func pollDelay(elapsed: Duration) -> Duration {
        elapsed < .seconds(60) ? .seconds(5) : .seconds(30)
    }
}

extension Screen where Value == ConnectedApps {
    /// Settings' Connected apps: the member's own, read with their token.
    public static let connectedApps = Screen(key: "me-connections", path: "/api/app/me/connections")
}
