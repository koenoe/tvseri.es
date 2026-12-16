import Foundation

/// A first sync's How far back, as the card carries it: the quick days as
/// definitions, the lines and the words. The days are found on the phone's
/// own calendar, as the web finds them on the browser's.
public struct SinceScope: Decodable, Sendable, Equatable {
    public struct Choice: Decodable, Sendable, Equatable, Identifiable {
        public let back: SinceBack
        public let id: String
        public let label: String
    }

    /// The row's line per choice: `{day}` the day written out, `{count}` the episodes
    public struct Lines: Decodable, Sendable, Equatable {
        public let everything: String
        public let everythingCounted: String
        public let lastSync: String
        public let since: String
    }

    public struct Words: Decodable, Sendable, Equatable {
        public struct Picker: Decodable, Sendable, Equatable {
            public let from: String
            public let message: String
            public let title: String
        }

        /// The day button's VoiceOver label: `{day}` its day
        public let change: String
        public let everything: String
        public let picker: Picker
        public let since: String
        public let title: String
    }

    public let choices: [Choice]
    /// The service's own line for Everything, where its history isn't one list
    public let everything: String?
    /// The day shown before the member picks one
    public let first: SinceBack
    public let lines: Lines
    /// Where the last sync on an earlier link reached (epoch ms)
    public let resumeFrom: Double?
    /// The history's length, for Everything's line
    public let total: Int?
    public let words: Words
}
