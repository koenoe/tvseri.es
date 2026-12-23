extension Home {
    /// One season in stills, in the words the web draws it with.
    public struct Stills: Decodable, Sendable, Equatable {
        public struct Season: Decodable, Sendable, Equatable {
            public var number: Int
            public var poster: String
        }

        public struct Still: Decodable, Sendable, Equatable, Identifiable {
            /// "E01".
            public var code: String
            public var episodeNumber: Int
            public var image: String
            /// "The Bear S02E01 Beef", for VoiceOver.
            public var label: String

            public var id: Int { episodeNumber }
        }

        /// "10 episodes, June 2023" (non-breaking within each part).
        public var facts: String
        public var season: Season
        public var show: Tile
        /// At most 12.
        public var stills: [Still]
        /// "The Bear, season 2 in stills".
        public var title: String
        /// "Open The Bear".
        public var open: String
    }
}
