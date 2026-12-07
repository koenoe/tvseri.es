import Foundation

extension Home {
    /// Today's feature (the web's `Feature`): one kind a day, in the words
    /// the web's card draws (`contract/app/home/feature-*.json`). A kind this
    /// build doesn't know draws nothing.
    public struct Feature: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case archive
            case binge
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
            /// "Open The Wire".
            public var open: String?
        }

        /// The Binge calculator: its choices, each with every plan the
        /// switches can ask for, worded by the server from the answer's day
        /// (the web's `planBinge`), and the card's control words.
        public struct Binge: Decodable, Sendable, Equatable {
            public struct Choice: Decodable, Sendable, Equatable {
                /// "186 episodes · 76h 39m".
                public var facts: String
                /// Minutes per episode, on average (production sends 66.2).
                public var runtime: Double
                /// Episodes per season.
                public var seasons: [Int]
                public var show: Tile
                /// "Open Dark".
                public var open: String?
                /// One per episodes-a-night × nights; nil from a server that
                /// predates them.
                public var plans: [Plan]?
            }

            /// Watching `perNight` episodes on the `nights` chosen, from tonight.
            public struct Plan: Decodable, Sendable, Equatable {
                public var perNight: Int
                /// "every", "weeknights", "weekends".
                public var nights: String
                /// "Fri Feb 26".
                public var finish: String
                /// A far finish in words ("In 2 years"); nil when near.
                public var fromTonight: String?
                /// "Feb 26": under this plan's Each night option.
                public var landing: String
                /// ["48m a night", "every night", "85 nights"], drawn with " · ".
                public var line: [String]
                public var ladder: Ladder
            }

            /// When each season is done, on one axis from tonight (0) to the
            /// last night (1).
            public struct Ladder: Decodable, Sendable, Equatable {
                public struct Row: Decodable, Sendable, Equatable {
                    /// "S3", "S6–10".
                    public var label: String
                    /// "Jan 16".
                    public var date: String
                    public var from: Double
                    public var to: Double
                    public var last: Bool
                    /// "Season 3 done January 16, 2027", for VoiceOver.
                    public var text: String
                }

                public struct Tick: Decodable, Sendable, Equatable {
                    public var at: Double
                    /// "Dec".
                    public var label: String
                    /// Drawn on a narrow axis too.
                    public var narrow: Bool
                }

                public struct Halfway: Decodable, Sendable, Equatable {
                    public var at: Double
                    public var label: String
                    public var text: String
                }

                /// "8 seasons, 170 episodes".
                public var title: String
                /// "When each one is done".
                public var note: String
                public var rows: [Row]
                public var ticks: [Tick]
                public var halfway: Halfway?
            }

            /// The card's own words, and the switches' options and defaults.
            public struct Words: Decodable, Sendable, Equatable {
                public struct Defaults: Decodable, Sendable, Equatable {
                    public var nights: String
                    public var perNight: Int
                }

                public struct NightsOption: Decodable, Sendable, Equatable {
                    public var label: String
                    public var nights: String
                }

                public struct PerNightOption: Decodable, Sendable, Equatable {
                    public var label: String
                    public var perNight: Int
                }

                /// "Another series".
                public var another: String
                public var defaults: Defaults
                /// "All done".
                public var done: String
                /// "Each night", "· where it lands".
                public var eachNight: String
                public var eachNightNote: String
                /// "Nights".
                public var nights: String
                public var nightsOptions: [NightsOption]
                public var perNightOptions: [PerNightOption]
                /// "Tonight", the axis's start.
                public var tonight: String
            }

            public var choices: [Choice]
            /// nil from a server that predates the worded plan.
            public var words: Words?
        }

        /// The next big premiere: tiles with their air day.
        public struct Countdown: Decodable, Sendable, Equatable {
            /// An item's words: "Open The Traitors".
            public struct Link: Decodable, Sendable, Equatable {
                public var open: String
            }

            public var items: [Tile]
            /// One per `items` entry, in order.
            public var links: [Link]?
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
                public var open: String?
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
            public var open: String?
        }

        public var kind: Kind
        /// "From the archive", "Next big premiere".
        public var label: String
        public var archive: Archive?
        public var binge: Binge?
        public var countdown: Countdown?
        public var didYouKnow: DidYouKnow?
        public var stills: Stills?
    }
}
