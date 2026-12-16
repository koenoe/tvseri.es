import Foundation

/// One part of a member's setup, in the welcome's order. A part a later
/// server adds is `unknown`: the welcome leaves its step out and the row's
/// bars still count it.
public enum SetupPart: String, OpenEnum, Encodable, CaseIterable {
    case services, watching, watched, username, history, unknown
}

/// Finish setting up (`AppSetupSchema`), while any part is open within 30
/// days of sign-up: the card on Home and the profile, and the empty states
/// that lead back into the welcome. Every word is the server's.
public struct AppSetup: Decodable, Sendable, Equatable {
    public struct Bar: Decodable, Sendable, Equatable {
        public var done: Bool
        public var part: SetupPart

        public init(done: Bool, part: SetupPart) {
            self.done = done
            self.part = part
        }
    }

    /// The preview art: the username stage's address and its `you` until
    /// the handle is known, `available` under it, the watching stage's
    /// sample episode `code`, and the services the services and history
    /// stages draw (the server's pick, with TMDB's logos).
    public struct Preview: Decodable, Sendable, Equatable {
        /// A service in the art; `picked` only when it is one of the
        /// member's own.
        public struct Service: Decodable, Sendable, Equatable, Identifiable {
            public var connection: String?
            public var id: Int
            public var logo: String
            public var name: String
            public var picked: Bool

            public init(connection: String? = nil, id: Int, logo: String, name: String, picked: Bool = false) {
                self.connection = connection
                self.id = id
                self.logo = logo
                self.name = name
                self.picked = picked
            }

            /// As Settings draws it (`ServiceLogo`).
            public var streamingService: StreamingService {
                StreamingService(connection: connection, id: id, logo: logo, name: name)
            }
        }

        public var address: String
        public var available: String
        public var code: String
        /// Empty from a server before the art named services, or when none
        /// could be read: the stage then draws no service tiles, never
        /// invented ones.
        public var services: [Service]
        public var you: String

        public init(address: String, available: String, code: String, services: [Service] = [], you: String) {
            self.address = address
            self.available = available
            self.code = code
            self.services = services
            self.you = you
        }

        private enum CodingKeys: String, CodingKey {
            case address, available, code, services, you
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            address = try c.decode(String.self, forKey: .address)
            available = try c.decode(String.self, forKey: .available)
            code = try c.decode(String.self, forKey: .code)
            // the art never takes the card down with it
            services = (try? c.decodeIfPresent([Service].self, forKey: .services)) ?? []
            you = try c.decode(String.self, forKey: .you)
        }
    }

    /// An empty state on Home that opens the welcome at one step.
    public struct Empty: Decodable, Sendable, Equatable {
        public var action: String
        public var body: String
        public var part: SetupPart
        public var title: String

        public init(action: String, body: String, part: SetupPart, title: String) {
            self.action = action
            self.body = body
            self.part = part
            self.title = title
        }
    }

    public struct Empties: Decodable, Sendable, Equatable {
        public var thisWeek: Empty

        public init(thisWeek: Empty) {
            self.thisWeek = thisWeek
        }
    }

    /// Step-specific CTA label, e.g. "Add series", "Connect a service".
    public var action: String
    public var bars: [Bar]
    /// Short explanation of what the next step unlocks.
    public var body: String
    /// "2 of 5"
    public var count: String
    public var doneCount: Int
    public var empty: Empties
    /// Current username shown in the username preview stage (when known).
    public var handle: String?
    /// Next step headline, e.g. "Bring in your watch history".
    public var heading: String
    /// "What you’re watching next · 2 of 5 done"
    public var line: String
    /// The first open part: where the CTA opens the welcome.
    public var next: SetupPart
    /// Up to 3 poster URLs for the Watching / Watched preview stage.
    public var posters: [String]
    public var preview: Preview
    /// "Finish setting up"
    public var title: String
    public var total: Int

    public init(
        action: String,
        bars: [Bar],
        body: String = "",
        count: String,
        doneCount: Int,
        empty: Empties,
        handle: String? = nil,
        heading: String = "",
        line: String,
        next: SetupPart,
        posters: [String] = [],
        preview: Preview,
        title: String,
        total: Int
    ) {
        self.action = action
        self.bars = bars
        self.body = body
        self.count = count
        self.doneCount = doneCount
        self.empty = empty
        self.handle = handle
        self.heading = heading
        self.line = line
        self.next = next
        self.posters = posters
        self.preview = preview
        self.title = title
        self.total = total
    }

    private enum CodingKeys: String, CodingKey {
        case action, bars, body, count, doneCount, empty, handle, heading, line, next, posters, preview, title, total
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        next = try c.decode(SetupPart.self, forKey: .next)
        action = try c.decode(String.self, forKey: .action)
        bars = try c.decode([Bar].self, forKey: .bars)
        body = try c.decode(String.self, forKey: .body)
        count = try c.decode(String.self, forKey: .count)
        doneCount = try c.decode(Int.self, forKey: .doneCount)
        empty = try c.decode(Empties.self, forKey: .empty)
        handle = try c.decodeIfPresent(String.self, forKey: .handle)
        heading = try c.decode(String.self, forKey: .heading)
        line = try c.decode(String.self, forKey: .line)
        posters = try c.decode([String].self, forKey: .posters)
        preview = try c.decode(Preview.self, forKey: .preview)
        title = try c.decode(String.self, forKey: .title)
        total = try c.decode(Int.self, forKey: .total)
    }
}
