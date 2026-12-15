import Foundation

/// One part of a member's setup, in the welcome's order. A part a later
/// server adds is `unknown`: the welcome leaves its step out and the row's
/// bars still count it.
public enum SetupPart: String, OpenEnum, Encodable, CaseIterable {
    case services, watching, watched, username, history, unknown
}

/// Finish setting up (`AppSetupSchema`), while any part is open within 30
/// days of sign-up: the card on Home and the profile, and the empty states
/// that lead back into the welcome. Every word is the server's; older servers
/// that omit `heading`/`body`/`handle`/`posters` decode cleanly with step
/// fallbacks so the card still renders before the backend rolls out.
public struct AppSetup: Decodable, Sendable, Equatable {
    public struct Bar: Decodable, Sendable, Equatable {
        public var done: Bool
        public var part: SetupPart

        public init(done: Bool, part: SetupPart) {
            self.done = done
            self.part = part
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
        public var continueWatching: Empty
        public var thisWeek: Empty

        public init(continueWatching: Empty, thisWeek: Empty) {
            self.continueWatching = continueWatching
            self.thisWeek = thisWeek
        }
    }

    /// Step-specific CTA label, e.g. "Add watching", "Pick your services".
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
    /// Next step headline, e.g. "Say what you’re watching".
    public var heading: String
    /// "What you’re watching next · 2 of 5 done"
    public var line: String
    /// The first open part: where the CTA opens the welcome.
    public var next: SetupPart
    /// Up to 3 poster URLs for the Watching / Watched preview stage.
    public var posters: [String]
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
        self.title = title
        self.total = total
    }

    private enum CodingKeys: String, CodingKey {
        case action, bars, body, count, doneCount, empty, handle, heading, line, next, posters, title, total
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let next = try c.decode(SetupPart.self, forKey: .next)
        let fallback = Self.fallbackCopy(for: next)
        self.next = next
        action = try c.decode(String.self, forKey: .action)
        bars = try c.decode([Bar].self, forKey: .bars)
        body = try c.decodeIfPresent(String.self, forKey: .body) ?? fallback.body
        count = try c.decode(String.self, forKey: .count)
        doneCount = try c.decode(Int.self, forKey: .doneCount)
        empty = try c.decode(Empties.self, forKey: .empty)
        handle = try c.decodeIfPresent(String.self, forKey: .handle)
        heading = try c.decodeIfPresent(String.self, forKey: .heading) ?? fallback.heading
        line = try c.decode(String.self, forKey: .line)
        posters = try c.decodeIfPresent([String].self, forKey: .posters) ?? []
        title = try c.decode(String.self, forKey: .title)
        total = try c.decode(Int.self, forKey: .total)
    }

    private static func fallbackCopy(for part: SetupPart) -> (heading: String, body: String) {
        switch part {
        case .services:
            (
                "Pick your streaming services",
                "Choose where you watch so availability and recommendations start from yours."
            )
        case .watching:
            (
                "Say what you’re watching",
                "Mark where you’re up to in the series on your screen. Your next episodes appear on Home and Up next."
            )
        case .watched:
            (
                "Mark what you’ve seen",
                "Tap series you’ve already finished so your library is organised and recommendations stay fresh."
            )
        case .username:
            (
                "Choose your username",
                "Keep your generated handle or pick your own short address at tvseri.es/u/you."
            )
        case .history, .unknown:
            (
                "Bring in your watch history",
                "Connect a service and every episode you’ve watched there comes in, with its date, and keeps coming in."
            )
        }
    }
}
