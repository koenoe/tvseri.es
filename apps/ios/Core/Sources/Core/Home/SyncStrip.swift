import Foundation

extension HomeMe {
    /// A first sync's own edge on Home (spec §1.5): while it runs, and done
    /// for the day; the next day `syncNote` takes over. Worded by the
    /// server in parts, as the sync note; the app writes nothing.
    public struct SyncStrip: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            /// "Netflix is bringing in your history"
            case running
            /// "Netflix · first sync done", for the day
            case firstDone = "first-done"
            case unknown
        }

        public let colours: ConnectionCard.Colours
        /// The episodes brought in so far: the count line's number, rolled
        public let count: Int
        public let kind: Kind
        /// Line 2: "**9 episodes** so far"
        public let line: [SyncNote.Part]
        public let logo: String
        /// The series landed so far, newest first
        public let posters: [PassPoster]
        /// When the run was asked for (epoch ms), while it waits or runs:
        /// Home reads itself again until it ends
        public let running: Double?
        /// The pass it opens on Connected apps
        public let service: String
        /// Line 1: "**Netflix** is bringing in your history"
        public let title: [SyncNote.Part]
    }
}
