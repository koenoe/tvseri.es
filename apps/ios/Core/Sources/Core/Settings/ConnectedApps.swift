import Foundation

/// Settings' Connected apps (`GET /api/app/me/connections`): the web's page
/// decided and worded on the server, every service's card in its order, so
/// a rule or a word changes without an App Store release. One read of the
/// viewer's links; read when the page shows and after each of its writes.
public struct ConnectedApps: Decodable, Sendable, Equatable {
    public struct Words: Decodable, Sendable, Equatable {
        /// Done in the sign-in, which hands the session over
        public let done: String
        /// The heading over the services the member doesn't have
        public let more: String
        /// A Connect, a link or a Disconnect whose request got no answer
        public let unreachable: String
    }

    /// A group's heading
    public struct Groups: Decodable, Sendable, Equatable {
        public struct Streaming: Decodable, Sendable, Equatable {
            public let title: String
        }

        /// Plex's group: its heading and what Plex needs ("Needs Plex Pass")
        public struct MediaServer: Decodable, Sendable, Equatable {
            public let note: String
            public let title: String
        }

        public let mediaServer: MediaServer
        public let streaming: Streaming
    }

    public var cards: [ConnectionCard]
    public let groups: Groups
    public let howItWorks: HowItWorks
    public let lede: String
    /// Plex's card; nil when its status couldn't be read (never "not
    /// connected")
    public var plex: PlexCard?
    /// The Settings row's line ("Netflix connected"; an invite when nothing is)
    public let summary: String
    /// Plex's moment after the line, while it alone receives
    public let summaryAt: Moment?
    public let wallet: Wallet
    public let words: Words

    /// A pass's colours, Plex's included
    public func colours(of id: String) -> ConnectionCard.Colours? {
        cards.first { $0.id == id }?.colours ?? (id == "plex" ? plex?.colours : nil)
    }

    /// The passes' stack (the server's `walletOf`): `cards` keep the order
    /// Streaming services shares, so the stack's own order rides apart
    public struct Wallet: Decodable, Sendable, Equatable {
        /// The linked passes, Plex's `plex` included, as they were connected
        public let order: [String]

        public init(order: [String]) {
            self.order = order
        }
    }

    public static let connectedApps = Screen<ConnectedApps>(key: "settings-connected-apps", path: "/api/app/me/connections")
}

/// A service's card (`ServicePanel` on the web).
public struct ConnectionCard: Decodable, Sendable, Equatable, Identifiable {
    public struct Colours: Decodable, Sendable, Equatable {
        public struct Pill: Decodable, Sendable, Equatable {
            public let fill: String
            public let ink: String
        }

        /// One more light over the ground, from the top left corner: an
        /// ellipse of these radii in points (Plex's gold)
        public struct Glow: Decodable, Sendable, Equatable {
            public struct Stop: Decodable, Sendable, Equatable {
                public let at: Double
                public let colour: String
                public let opacity: Double
            }

            public let height: Double
            public let stops: [Stop]
            public let width: Double
        }

        /// What an opened pass stands on: its ground over the whole screen,
        /// washed and lit with the brand, and its blocks' one colour
        public struct Opened: Decodable, Sendable, Equatable {
            public struct Block: Decodable, Sendable, Equatable {
                public let colour: String
                public let fill: Double
                public let rim: Double
            }

            public let block: Block
            public let ground: String
            /// The brand's share behind the pass, then halfway out
            public let halo: [Double]
            /// The brand's share at the top, then the bottom
            public let wash: [Double]
        }

        /// The dot, the available card's edge and the connected tint
        public let brand: String
        /// Drawn over the other lights; nil for all but Plex
        public let glow: Glow?
        /// The connected panel's ground
        public let ground: String
        /// The pass's glows, worked out on the server so every line on it
        /// keeps 4.5:1 (`litOf`): the top-left corner's share of the brand
        public let lit: Double
        /// The bottom-right glow's share
        public let lit2: Double
        public let opened: Opened
        public let pill: Pill
    }

    public struct ReviewCue: Decodable, Sendable, Equatable {
        /// "Review"
        public let button: String
        /// "30 to review"
        public let line: String

        /// The line with `left` in place of the `count` it was worded for:
        /// the member settles entries before the card is read again. Nil
        /// once none is left.
        public func line(left: Int, of count: Int) -> String? {
            left > 0 ? line.replacing(SyncScope.grouped(count), with: SyncScope.grouped(left)) : nil
        }
    }

    public struct Pill: Decodable, Sendable, Equatable {
        public enum Tone: String, Decodable, Sendable {
            /// The brand's fill
            case connected
            /// The app can't connect it: the extension does (Disney+)
            case unavailable
            /// The member should look
            case warning
        }

        public let tone: Tone
        public let word: String
    }

    public struct Profile: Decodable, Sendable, Equatable {
        /// "Robin · 1,203 episodes in its history"
        public let line: String
        /// "Netflix profile"
        public let title: String
    }

    /// Disconnect's words: the card's button, the dialog's message and its
    /// two ways (also out of Your services, first when signed out)
    public struct Disconnect: Decodable, Sendable, Equatable {
        public struct Remove: Decodable, Sendable, Equatable {
            public let confirm: String
            /// The default: the service signed the member out
            public let first: Bool
        }

        public let confirm: String
        public let label: String
        public let message: String
        public let remove: Remove
    }

    /// A fact the state doesn't change ("Manual sync only"), `short` where
    /// room is tight
    public struct Fact: Decodable, Sendable, Equatable {
        public let short: String
        public let word: String
    }

    /// The card's ground: colour means live
    public enum Surface: String, Decodable, Sendable {
        case available
        case connected
        /// The app can't connect it: muted, no brand edge
        case unavailable
    }

    public enum State: String, Decodable, Sendable {
        case none
        case on
        case signedOut = "signed-out"
        /// Linked, waiting for its first sync
        case wait
    }

    /// What the sign-in needs: the page to open, how the web view presents
    /// itself there, which cookie means signed in, and its words.
    public struct SignIn: Decodable, Sendable, Equatable {
        public struct Words: Decodable, Sendable, Equatable {
            public let hint: String
            public let linking: String
            public let notSignedIn: String
            public let title: String
        }

        /// The session's cookies sit on this domain or a subdomain of it
        public let cookieDomain: String
        /// The cookie whose presence means signed in
        public let sessionCookie: String
        public let url: URL
        /// The web view's user agent: the sync reads as the same browser
        public let userAgent: String
        public let words: Words
    }

    public struct Status: Decodable, Sendable, Equatable {
        /// The line's mark (`passDot`): one mark, one drawing; an unknown
        /// mark draws as `none`
        public enum Dot: String, Decodable, Sendable {
            case dash
            /// Signed out, or a refused Plex URL
            case need
            case none
            case paused
            case receiving
            /// A run under way
            case running
            case wait

            public init(from decoder: any Decoder) throws {
                self = try Dot(rawValue: decoder.singleValueContainer().decode(String.self)) ?? .none
            }
        }

        /// Words after the moment (" · Robin"); nil for none
        public let after: String?
        /// The last sync, worded after `text` on the device's clock
        /// (`RelativeDate.moment`); nil for none
        public let at: Double?
        /// White while it syncs as it should; quiet otherwise
        public let dot: Dot
        public let strong: Bool
        public let text: String

        /// The line with its moment worded on this device's clock (a
        /// service's card and Plex's alike)
        public func line(now: Date, timeZone: TimeZone = .current) -> String {
            guard let at else { return text + (after ?? "") }
            return text + RelativeDate.moment(Date(timeIntervalSince1970: at / 1000), now: now, timeZone: timeZone) + (after ?? "")
        }
    }

    /// The series a first sync brought in so far, while it runs
    public let broughtIn: BroughtIn?
    public let colours: Colours
    /// Connect's label ("Connect", "Connect again"); nil while connected and well
    public let connect: String?
    /// While linked
    public let disconnect: Disconnect?
    public let fact: Fact?
    public let id: String
    /// The newest episode its syncs marked (on a signed-out pass, the
    /// newest the link read)
    public let lastWatched: PassLastWatched?
    /// TMDB's logo, as Settings' services carry it
    public let logo: String
    public let name: String
    /// In place of the steps: why the app can't connect it (the extension does)
    public let note: String?
    /// The titles its syncs won't match again (Not this series), linked or
    /// not: while not linked and above 0, its row opens to that list and
    /// Connect
    public let notThisShow: Int
    public let pill: Pill?
    /// The profile the sync reads, where the service has them
    public let profile: Profile?
    /// Above the connected body once the service signed the session out
    public let reconnect: String?
    /// Entries the sync couldn't settle, left to review
    public let review: Int
    /// The same as the pass's head says it, while that is all it needs; nil
    /// with nothing to review, or signed out
    public let reviewCue: ReviewCue?
    /// How far back, while the first sync is still to start
    public let scope: SinceScope?
    /// Connect's sign-in in the app, while there is a Connect to press
    public let signIn: SignIn?
    public let state: State
    public let status: Status
    /// The setup steps while not connected
    public let steps: [String]
    public let surface: Surface
    /// The Sync row while connected
    public let sync: SyncRow?
    /// Sync now's label where the member may
    public let syncNow: String?
    /// The week on a live pass
    public let week: PassWeek?

    /// A first sync's arrivals so far: "Brought in · {n}" (`count` nil on a
    /// run from before series were counted), the newest posters, and
    /// `empty` before the first lands
    public struct BroughtIn: Decodable, Sendable, Equatable {
        public let count: Int?
        public let empty: String
        public let posters: [PassPoster]
        public let title: String
    }

    /// The Sync row (the web's `ServiceSyncRow`): the server's line, a lead
    /// and counts that roll on their own.
    public struct SyncRow: Decodable, Sendable, Equatable {
        public struct Count: Decodable, Sendable, Equatable, Identifiable {
            public let count: Int?
            public let key: String
            public let words: String
            public var id: String { key }
        }

        public let counts: [Count]
        /// "Last sync {at}", once one has run
        public let last: Moment?
        public let lead: String?
        /// When the run under way was asked for (epoch ms), while it waits
        /// or runs: the page reads itself again until it ends
        public let running: Double?
        /// The series the run has brought in so far; nil drops "from n
        /// series" (W, 17 Dec)
        public let series: Int?
        /// How far back the first sync reads (under way) or read (after,
        /// read only): `line` with `{day}` for `at` written out, or
        /// Everything's line (`at` nil)
        public let since: Since?
        public let title: String

        public struct Since: Decodable, Sendable, Equatable {
            public let at: Double?
            public let line: String
            /// "How far back", the page's row title once the first sync read
            public let title: String

            /// The line with its day on the phone's calendar
            public var written: String {
                guard let at else { return line }
                return line.replacing("{day}", with: SyncScope.dayWords(Date(timeIntervalSince1970: at / 1000)))
            }
        }

        /// The line as one string, as VoiceOver hears it
        public var spoken: String {
            ([lead].compactMap { $0 }.filter { !$0.isEmpty }
                + counts.map { count in count.count.map { "\(SyncScope.grouped($0)) \(count.words)" } ?? count.words })
                .joined(separator: " · ")
        }
    }

    /// What the card's detail (`ConnectionDetail`) is read for: a link, a
    /// Disconnect or a run that landed changes it; a poll mid-run doesn't,
    /// so an open card isn't read again on every poll
    public var detailVersion: String {
        "\(id)|\(state.rawValue)|\(sync?.last?.at ?? 0)"
    }

}

/// How it works: the sign-in's path drawn as a diagram, in the app's words
/// (across open wide, down closed and held tall), its caption and the repo
public struct HowItWorks: Decodable, Sendable, Equatable {
    public struct Layout: Decodable, Sendable, Equatable {
        public struct Node: Decodable, Sendable, Equatable {
            public let accent: Bool
            public let icon: String
            public let lines: [String]
            public let step: Int
            public let title: String
        }

        public struct Pill: Decodable, Sendable, Equatable {
            public let cyan: Bool
            public let lines: [String]
            public let step: Int
        }

        public struct Zone: Decodable, Sendable, Equatable {
            public let label: String
            public let sub: String?
        }

        /// The watch history on the service: its words and the services'
        /// logos (by id, each card's own `logo`)
        public struct Service: Decodable, Sendable, Equatable {
            public let line: String
            public let logos: [String]
            public let title: String
        }

        public let nodes: [Node]
        public let pills: [Pill]
        /// Coming with M3; drawn empty until then
        public let service: Service?
        public let zones: [Zone]
    }

    public struct Repo: Decodable, Sendable, Equatable {
        public let label: String
        public let url: String
    }

    public let across: Layout
    public let caption: String
    public let down: Layout
    /// The diagram as VoiceOver hears it
    public let label: String
    /// The button that opens it
    public let open: String
    public let repo: Repo
    public let title: String
}

/// A series' poster in a pass's row of them, newest first
public struct PassPoster: Decodable, Sendable, Equatable, Identifiable {
    public let poster: String?
    public let seriesId: Int
    public let title: String
    public var id: Int { seriesId }
}

/// A pass's last watched (Plex's last scrobble): the newest episode it
/// marked, with its series' poster
public struct PassLastWatched: Decodable, Sendable, Equatable {
    /// `day-first`: "Today, 11:00"
    public let at: Moment
    /// The series' landscape picture and its logo; nil where it has none
    public let backdrop: String?
    public let logo: String?
    /// "S01E03"; nil where the service named no episode
    public let code: String?
    public let episodeTitle: String?
    /// "Last watched", "Last scrobble"
    public let heading: String
    public let poster: String?
    public let seriesId: Int?
    public let title: String
}

/// A live pass's week: every mark of the last eight days as instants
/// (epoch ms), bucketed on the device's calendar (`WeekBars`)
public struct PassWeek: Decodable, Sendable, Equatable {
    /// "Your week", beside the days: the pass's head names the service
    public let label: String
    public let marks: [Double]
    /// "Your week on Netflix"
    public let title: String
}
