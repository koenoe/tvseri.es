import Foundation

/// One part of a member's setup, in the welcome's order. A part a later
/// server adds is `unknown`: the welcome leaves its step out and the row's
/// bars still count it.
public enum SetupPart: String, OpenEnum, CaseIterable {
    case services, watching, watched, username, history, unknown
}

/// Finish setting up (`AppSetupSchema`), while any part is open within 30
/// days of sign-up: the row on Home and the profile, and the empty states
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

    /// "Continue"
    public var action: String
    public var bars: [Bar]
    /// "2 of 5"
    public var count: String
    public var doneCount: Int
    public var empty: Empties
    /// "What you’re watching next · 2 of 5 done"
    public var line: String
    /// The first open part: where Continue opens the welcome.
    public var next: SetupPart
    /// "Finish setting up"
    public var title: String
    public var total: Int

    public init(
        action: String,
        bars: [Bar],
        count: String,
        doneCount: Int,
        empty: Empties,
        line: String,
        next: SetupPart,
        title: String,
        total: Int
    ) {
        self.action = action
        self.bars = bars
        self.count = count
        self.doneCount = doneCount
        self.empty = empty
        self.line = line
        self.next = next
        self.title = title
        self.total = total
    }
}
