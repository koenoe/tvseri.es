import Foundation

extension Home {
    /// Today's toy (the web's `Toy`): one kind a day, in the words the web's
    /// card draws (`contract/app/home/toy-*.json`). A kind this build doesn't
    /// know draws nothing.
    public struct Toy: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case connectedBy = "connected-by"
            case versus
            case whatsOn = "whats-on"
            case whereSet = "where-set"
            case unknown
        }

        /// Connected by: chains of series and the people between them.
        public struct ConnectedBy: Decodable, Sendable, Equatable {
            public struct Node: Decodable, Sendable, Equatable {
                public enum Kind: String, OpenEnum {
                    case show, person, unknown
                }

                public var id: Int
                /// A show's poster or a person's face.
                public var image: String
                public var kind: Kind
                /// What VoiceOver says.
                public var label: String
                public var name: String
                /// "Hal · Walter White"; '' for a show.
                public var roles: String
                /// "Open Breaking Bad"; '' for a person.
                public var open: String?
            }

            public struct Path: Decodable, Sendable, Equatable {
                public var nodes: [Node]
                /// "Malcolm in the Middle to Better Call Saul, in 2 steps".
                public var title: String
            }

            public var paths: [Path]
            /// "Another path".
            public var another: String?
        }

        /// Versus: two similar series side by side.
        public struct Versus: Decodable, Sendable, Equatable {
            public struct Side: Decodable, Sendable, Equatable {
                public var id: Int
                public var poster: String
                public var title: String
                /// "Open Dark".
                public var open: String?
            }

            public struct Row: Decodable, Sendable, Equatable {
                public enum Winner: String, OpenEnum {
                    case left, right, unknown
                }

                /// "Score", "Seasons", "Episodes", "On air".
                public var label: String
                public var left: String
                public var right: String
                /// nil for a tie or a row without one.
                public var winner: Winner?
            }

            public struct Pair: Decodable, Sendable, Equatable {
                public var left: Side
                public var right: Side
                public var rows: [Row]
            }

            /// "Tap the one you would start".
            public var hint: String
            /// "Similar. Which first?".
            public var line: String
            public var pairs: [Pair]
            /// "Another pair".
            public var another: String?
        }

        /// What's on: channels, each a network and a series.
        public struct WhatsOn: Decodable, Sendable, Equatable {
            public struct Network: Decodable, Sendable, Equatable {
                /// The square icon, or ''.
                public var icon: String
                public var id: Int
                public var name: String
                /// The wide logo, or '' (the name is written).
                public var wordmark: String
            }

            public struct Channel: Decodable, Sendable, Equatable {
                /// "All on HBO" beside Open, to the network's landing; nil
                /// without one (or one this build can't open or read).
                public var all: LandingLink?
                /// "Channel 01, HBO: The Wire", for VoiceOver.
                public var label: String
                public var network: Network
                /// "01".
                public var number: String
                public var show: Tile
                /// "CH 01" on the screen.
                public var screen: String?
                /// "Open The Boys".
                public var open: String?

                private enum CodingKeys: String, CodingKey {
                    case all, label, network, number, show, screen, open
                }

                public init(from decoder: any Decoder) throws {
                    let c = try decoder.container(keyedBy: CodingKeys.self)
                    all = c.section(LandingLink.self, forKey: .all).flatMap { $0.target == nil ? nil : $0 }
                    label = try c.decode(String.self, forKey: .label)
                    network = try c.decode(Network.self, forKey: .network)
                    number = try c.decode(String.self, forKey: .number)
                    show = try c.decode(Tile.self, forKey: .show)
                    screen = try c.decodeIfPresent(String.self, forKey: .screen)
                    open = try c.decodeIfPresent(String.self, forKey: .open)
                }
            }

            public var channels: [Channel]
            /// "Channel up", "Channel down", "Channels" (VoiceOver).
            public var up: String?
            public var down: String?
            public var list: String?
        }

        /// Where are they set: places on a map, each with its series.
        public struct WhereSet: Decodable, Sendable, Equatable {
            public struct Place: Decodable, Sendable, Equatable {
                /// "Set in Baltimore".
                public var chip: String
                public var lat: Double
                public var lng: Double
                public var name: String
                /// The first is the day's pick.
                public var shows: [Tile]
                public var slug: String
                /// "Previous series set in Albuquerque", "Next series set
                /// in Albuquerque" (VoiceOver).
                public var previous: String?
                public var next: String?
                /// One per `shows` entry, in order.
                public var links: [Link]?
            }

            /// A series tile's words: "Breaking Bad, set in Albuquerque",
            /// "Open Breaking Bad".
            public struct Link: Decodable, Sendable, Equatable {
                public var label: String
                public var open: String
            }

            public var places: [Place]
            /// The featured place's index.
            public var start: Int
            /// "Map of where series are set" (VoiceOver).
            public var map: String?
        }

        public var kind: Kind
        /// "Connected by", "Where are they set?".
        public var label: String
        public var connectedBy: ConnectedBy?
        public var versus: Versus?
        public var whatsOn: WhatsOn?
        public var whereSet: WhereSet?
    }
}
