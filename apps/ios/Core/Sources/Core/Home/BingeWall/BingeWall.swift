extension Home {
    /// One of What to binge's walls (the web's `BingeWall`): series with the
    /// time they take. Its name, the sizes of its pictures and the nights a
    /// pick takes are worked out here, by the rules in
    /// `contract/rules/binge-wall/`: they follow the viewer's day and place.
    public struct BingeWall: Decodable, Sendable, Equatable {
        /// How long a wall lasts, shortest first.
        public enum Key: String, OpenEnum {
            case tonight, weekend, month, season
            case unknown
        }

        public struct Pick: Decodable, Sendable, Equatable, Identifiable {
            /// Why it's theirs.
            public enum Own: String, OpenEnum {
                case watching, watchlist
                case unknown
            }

            public var episodes: Int
            /// Spoken: "The Wire, 5 seasons, 60 hours, on your watchlist".
            public var label: String
            /// What a picture's size and the nights go by.
            public var minutes: Double
            /// "Open The Wire".
            public var open: String
            /// Nil for one that isn't theirs yet.
            public var own: Own?
            /// Its facts: how long, which part of it, its genre.
            public var show: Tile

            public var id: Int { show.id }
        }

        public var key: Key
        public var picks: [Pick]
    }
}

extension Home.Section {
    /// The walls this build draws, shortest first: one with a key it knows
    /// and a picture to draw.
    public var walls: [Home.BingeWall] {
        (bingeWalls ?? []).compactMap { wall in
            guard wall.key != .unknown else { return nil }
            var drawn = wall
            drawn.picks = wall.picks.filter { $0.minutes > 0 && $0.episodes > 0 }
            return drawn.picks.isEmpty ? nil : drawn
        }
    }
}
