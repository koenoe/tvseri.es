import Foundation

/// Plex's card (the web's `PlexPanel`): a webhook URL the member pastes
/// into Plex, never the token itself (`plexURL()` reads it, kept nowhere).
/// Its look and words are the server's; a write answers the card again.
public struct PlexCard: Decodable, Sendable, Equatable {
    /// A destructive action behind a question, and its toast once done
    public struct Confirmed: Decodable, Sendable, Equatable {
        public let confirm: String
        public let label: String
        public let message: String
        public let toast: String
    }

    public struct Actions: Decodable, Sendable, Equatable {
        public let disconnect: Confirmed
        public let newUrl: Confirmed
    }

    public struct Create: Decodable, Sendable, Equatable {
        public let label: String
        public let toast: String
    }

    public struct Options: Decodable, Sendable, Equatable {
        public struct Pause: Decodable, Sendable, Equatable {
            public let line: String
            public let on: Bool
            /// The toasts after a change; Undo sends the other value back,
            /// untoasted
            public let paused: String
            public let resumed: String
            public let title: String
            public let undo: String
        }

        public struct Who: Decodable, Sendable, Equatable {
            public enum Choice: String, Decodable, Sendable {
                case all, me
            }

            public struct Lines: Decodable, Sendable, Equatable {
                public let all: String
                public let me: String
            }

            /// The other segment: "Only Robin", sending `accountId`; "Only
            /// you", off, until a play has named an account
            public struct Me: Decodable, Sendable, Equatable {
                public let accountId: Int?
                public let label: String
            }

            public let all: String
            public let choice: Choice
            public let lines: Lines
            public let me: Me
            public let title: String

            public func line(_ choice: Choice) -> String {
                choice == .all ? lines.all : lines.me
            }
        }

        public let pause: Pause
        public let who: Who
    }

    public enum State: String, Decodable, Sendable {
        case broken, none, on, paused, wait
    }

    /// The URL field: up to the token, then the mask until Show
    public struct URLField: Decodable, Sendable, Equatable {
        public struct Words: Decodable, Sendable, Equatable {
            public let copied: String
            public let copy: String
            public let copyFailed: String
            public let hide: String
            public let loadFailed: String
            public let show: String
            /// The page's group: "Your URL"
            public let title: String
        }

        public let mask: String
        public let prefix: String
        public let words: Words
    }

    public let actions: Actions?
    public let colours: ConnectionCard.Colours
    public let create: Create?
    /// The last scrobble, on the pass (live, paused)
    public let lastWatched: PassLastWatched?
    public let name: String
    public let options: Options?
    public let pill: ConnectionCard.Pill?
    public let state: State
    public let status: ConnectionCard.Status
    public let steps: [String]
    public let surface: ConnectionCard.Surface
    public let url: URLField?
    /// The week's scrobbles, as a service pass's week
    public let week: PassWeek?

    /// What the open card's detail is read for: a play that landed, a
    /// pause, a link or a disconnect
    public var detailVersion: String {
        "plex|\(state.rawValue)|\(status.at ?? 0)"
    }
}

/// `GET /api/app/me/plex`: the open card's live activity once a play arrived
public struct PlexDetail: Decodable, Sendable, Equatable {
    public let activity: ConnectionDetail.Activity?

    public static let screen = Screen<PlexDetail>(key: "settings-plex", path: "/api/app/me/plex")
}

/// A Plex write's answer: the card again; nil when it couldn't be read
public struct PlexReply: Decodable, Sendable, Equatable {
    public let plex: PlexCard?
}

extension AppModel {
    /// Plex's open card
    public func loadPlexDetail(joining: Bool = true) async throws(LoadError) -> PlexDetail {
        try await load(PlexDetail.screen, joining: joining)
    }

    /// Create my Plex URL, or New URL (the old one stops at once)
    public func createPlexURL() async throws(LoadError) -> PlexReply {
        let reply = try await sendProfileRequest(PlexReply.self) {
            try await services.client.post("/api/app/me/plex")
        }
        plexChanged()
        return reply
    }

    /// Pause scrobbling, or whose plays count (an account a play named;
    /// nil: everyone). Only what's passed changes.
    public func updatePlex(paused: Bool? = nil, onlyAccountId: Int?? = nil) async throws(LoadError) -> PlexReply {
        struct Payload: Encodable {
            let paused: Bool?
            let onlyAccountId: Int??

            func encode(to encoder: any Encoder) throws {
                var c = encoder.container(keyedBy: CodingKeys.self)
                try c.encodeIfPresent(paused, forKey: .paused)
                // Everyone is an explicit null, not a missing key
                if let onlyAccountId { try c.encode(onlyAccountId, forKey: .onlyAccountId) }
            }

            private enum CodingKeys: String, CodingKey { case onlyAccountId, paused }
        }
        let reply = try await sendProfileRequest(PlexReply.self) {
            try await services.client.patch("/api/app/me/plex", json: Payload(paused: paused, onlyAccountId: onlyAccountId))
        }
        plexChanged()
        return reply
    }

    /// Disconnect: what Plex marked stays
    public func disconnectPlex() async throws(LoadError) -> PlexReply {
        let reply = try await sendProfileRequest(PlexReply.self) {
            try await services.client.delete("/api/app/me/plex")
        }
        plexChanged()
        return reply
    }

    /// The whole webhook URL, a secret: read for Show and Copy, kept in no
    /// screen cache, never on disk
    public func plexURL() async throws(LoadError) -> String {
        struct Answer: Decodable { let url: String }
        return try await sendProfileRequest(Answer.self) {
            try await services.client.post("/api/app/me/plex/url")
        }.url
    }

    private func plexChanged() {
        services.screens.remove(ConnectedApps.connectedApps)
        services.screens.remove(WelcomeHistory.screen)
        services.screens.remove(PlexDetail.screen)
        homeViewer.scheduleReloadAfterWrite(model: self)
    }
}
