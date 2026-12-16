import Foundation

/// Settings' Connected apps (`GET /api/app/me/connections`): the web's page
/// decided and worded on the server, every service's card in its order, so
/// a rule or a word changes without an App Store release. One read of the
/// viewer's links; read when the page shows and after each of its writes.
public struct ConnectedApps: Decodable, Sendable, Equatable {
    public struct Words: Decodable, Sendable, Equatable {
        public struct Disconnect: Decodable, Sendable, Equatable {
            /// The confirmation dialog's destructive button
            public let confirm: String
            /// The card's button
            public let label: String
            /// The dialog's message: what stays and what stops
            public let message: String
        }

        public let disconnect: Disconnect
        /// The heading over the services the member doesn't have
        public let more: String
        /// A Connect or a Disconnect whose request got no answer
        public let unreachable: String
    }

    public let cards: [ConnectionCard]
    public let lede: String
    /// Where "More you can connect" starts: the first card under it, or the
    /// count when none is
    public let more: Int
    /// The card open on arrival: the first one the member has to act on
    public let opens: String?
    /// The Settings row's line ("Netflix connected"); nil when nothing is
    public let summary: String?
    public let words: Words

    public static let connectedApps = Screen<ConnectedApps>(key: "settings-connected-apps", path: "/api/app/me/connections")
}

/// A service's card (`ServicePanel` on the web).
public struct ConnectionCard: Decodable, Sendable, Equatable, Identifiable {
    public struct Colours: Decodable, Sendable, Equatable {
        public struct Pill: Decodable, Sendable, Equatable {
            public let fill: String
            public let ink: String
        }

        /// The dot, the available card's edge and the connected tint
        public let brand: String
        /// The connected panel's ground
        public let ground: String
        public let pill: Pill
    }

    public struct Pill: Decodable, Sendable, Equatable {
        public enum Tone: String, Decodable, Sendable {
            /// The brand's fill
            case connected
            /// The member should look
            case warning
        }

        public let tone: Tone
        public let word: String
    }

    public struct Profile: Decodable, Sendable, Equatable {
        public let name: String
        /// "Netflix profile"
        public let title: String
    }

    public enum State: String, Decodable, Sendable {
        case none
        case on
        case signedOut = "signed-out"
        /// Linked, waiting for its first sync
        case wait
    }

    public struct Status: Decodable, Sendable, Equatable {
        /// The last sync, worded after `text` on the device's clock
        /// (`RelativeDate.moment`); nil for none
        public let at: Double?
        /// White while it syncs as it should; quiet otherwise
        public let strong: Bool
        public let text: String
    }

    public let colours: Colours
    /// Connect's label ("Connect", "Connect again"); nil while connected and well
    public let connect: String?
    public let id: String
    /// TMDB's logo, as Settings' services carry it
    public let logo: String
    public let name: String
    public let pill: Pill?
    /// The profile the sync reads, where the service has them
    public let profile: Profile?
    /// Above the connected body once the service signed the session out
    public let reconnect: String?
    public let state: State
    public let status: Status
    /// The setup steps while not connected
    public let steps: [String]

    /// Linked, whatever its sync is doing: Disconnect is there.
    public var isLinked: Bool { state != .none }

    /// The status line with its moment worded on this device's clock.
    public func statusLine(now: Date, timeZone: TimeZone = .current) -> String {
        guard let at = status.at else { return status.text }
        return status.text + RelativeDate.moment(Date(timeIntervalSince1970: at / 1000), now: now, timeZone: timeZone)
    }
}
