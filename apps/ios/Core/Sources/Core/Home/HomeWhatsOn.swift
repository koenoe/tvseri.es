extension Home {
    /// What's on: channels, each a network and a series, in the words the
    /// web draws them with.
    public struct WhatsOn: Decodable, Sendable, Equatable {
        public struct Network: Decodable, Sendable, Equatable {
            /// The square icon, or ''.
            public var icon: String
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
            /// "Open The Boys".
            public var open: String
            /// "CH 01" on the screen.
            public var screen: String
            public var show: Tile

            private enum CodingKeys: String, CodingKey {
                case all, label, network, number, open, screen, show
            }

            public init(from decoder: any Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                all = c.section(LandingLink.self, forKey: .all).flatMap { $0.target == nil ? nil : $0 }
                label = try c.decode(String.self, forKey: .label)
                network = try c.decode(Network.self, forKey: .network)
                number = try c.decode(String.self, forKey: .number)
                open = try c.decode(String.self, forKey: .open)
                screen = try c.decode(String.self, forKey: .screen)
                show = try c.decode(Tile.self, forKey: .show)
            }
        }

        public var channels: [Channel]
        /// "Channel up", "Channel down", "Channels" (VoiceOver).
        public var up: String
        public var down: String
        public var list: String
    }
}
