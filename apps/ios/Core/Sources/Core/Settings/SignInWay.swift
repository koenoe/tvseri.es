/// One way in from the config, in the server's order.
public struct SignInWay: Decodable, Sendable, Equatable, Identifiable {
    /// How the app runs a way.
    public enum Kind: Sendable, Equatable {
        /// Sign in with Apple, natively: the app's own button.
        case apple
        /// A passkey: the passkeys branch draws and runs it natively, so the
        /// lists here leave it out.
        case passkey
        /// Any other id: the auth server's flow in the browser sheet, opened
        /// straight on it (`provider=<id>` on `/authorize`).
        case web
    }

    /// Apple's button title, the HIG's: the app's, whatever the server sends.
    public static let appleLabel = "Continue with Apple"

    public var id: String
    public var label: String
    /// A line under the name ("We email you a code").
    public var detail: String?

    public var kind: Kind {
        switch id {
        case "apple": .apple
        case "passkey": .passkey
        default: .web
        }
    }

    /// The auth server's provider a web way opens.
    public var provider: String { id }

    public init(id: String, label: String, detail: String? = nil) {
        self.id = id
        self.label = id == "apple" ? Self.appleLabel : label
        self.detail = detail
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let id = try container.decode(String.self, forKey: .id)
        let label = try container.decode(String.self, forKey: .label)
        guard !id.isEmpty, !label.isEmpty else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A way needs an id and a name")
        }
        let detail = try container.decodeIfPresent(String.self, forKey: .detail)
        self.init(id: id, label: label, detail: detail?.isEmpty == true ? nil : detail)
    }

    private enum CodingKeys: String, CodingKey {
        case id, label, detail
    }
}
