extension Home {
    /// The next big premiere, in the stills' place when one is near: tiles
    /// with their air day.
    public struct Countdown: Decodable, Sendable, Equatable {
        /// An item's words: "Open The Traitors".
        public struct Link: Decodable, Sendable, Equatable {
            public var open: String
        }

        public var items: [Tile]
        /// One per `items` entry, in order.
        public var links: [Link]
    }
}
