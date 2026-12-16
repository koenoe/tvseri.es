import Foundation

/// `GET /api/app/me/passkeys` (`AppPasskeysSchema`), and the answer of every
/// add, rename and remove: the member's passkeys, newest first. Encodable so
/// a write's answer can be kept as the screen's.
public struct Passkeys: Codable, Sendable, Equatable {
    /// Below the account's limit (ten): Add a passkey is offered.
    public var canAdd: Bool
    /// A new account (its first day) with none yet: offer one once, quietly,
    /// after sign-up (`PasskeyOffer`).
    public var offer: Bool
    public var passkeys: [Passkey]
    /// The page's words, the web's own. `nil` in an answer kept from before
    /// the server sent them: the app's own words stand in.
    public var words: PasskeyWords?

    public init(canAdd: Bool, offer: Bool, passkeys: [Passkey], words: PasskeyWords? = nil) {
        self.canAdd = canAdd
        self.offer = offer
        self.passkeys = passkeys
        self.words = words
    }
}

/// One passkey as Settings lists it: never its key.
public struct Passkey: Codable, Sendable, Equatable, Identifiable {
    /// The credential id, base64url: the path of its rename and remove.
    public var id: String
    /// "iPhone": the device it was added on, or the member's own name.
    public var name: String
    /// ISO instants: the app words them (`line(now:)`).
    public var createdAt: String
    /// `nil` until it first signs in.
    public var lastUsedAt: String?

    public init(id: String, name: String, createdAt: String, lastUsedAt: String?) {
        self.id = id
        self.name = name
        self.createdAt = createdAt
        self.lastUsedAt = lastUsedAt
    }
}

extension Screen where Value == Passkeys {
    /// Settings' Passkeys (`GET /api/app/me/passkeys`).
    public static let passkeys = Screen(key: "settings-passkeys", path: "/api/app/me/passkeys")
}
