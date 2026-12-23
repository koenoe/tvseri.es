import Foundation

extension Home {
    /// Today's feature (the web's `Feature`): one kind a day, in the words
    /// the web's card draws (`contract/app/home/feature-*.json`). A kind this
    /// build doesn't know draws nothing.
    public struct Feature: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case archive
            case countdown
            case didYouKnow = "did-you-know"
            case stills
            case unknown
        }

        /// From the archive: an old series nobody is talking about.
        public struct Archive: Decodable, Sendable, Equatable {
            /// The tagline and why it's here, one paragraph.
            public var line: String
            public var show: Tile
            /// "24 years old, not trending this week".
            public var why: String
        }

        /// The next big premiere: tiles with their air day.
        public struct Countdown: Decodable, Sendable, Equatable {
            /// An item's words: "Open The Traitors".
            public struct Link: Decodable, Sendable, Equatable {
                public var open: String
            }

            public var items: [Tile]
            /// One per `items` entry, in order.
            public var links: [Link]
        }

        /// Did you know: a few facts, one card each.
        public struct DidYouKnow: Decodable, Sendable, Equatable {
            public struct Fact: Decodable, Sendable, Equatable {
                public var show: Tile
                /// The sentence.
                public var text: String
                /// "hours", "years on air".
                public var unit: String
                /// "1,234".
                public var value: String
                /// "Open Better Call Saul".
                public var open: String
            }

            public var facts: [Fact]
        }

        /// One season in stills.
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

        public var kind: Kind
        /// "From the archive", "Next big premiere".
        public var label: String
        public var archive: Archive?
        public var countdown: Countdown?
        public var didYouKnow: DidYouKnow?
        public var stills: Stills?
    }
}
