import Foundation

/// An open card's detail (`GET /api/app/me/connections/:service`), beside
/// the page's card: once the first sync landed, its activity (the newest
/// mark over its series' art, the week, the list); before it, the newest
/// entry the link read; and the titles a sync won't match again.
public struct ConnectionDetail: Decodable, Sendable, Equatable {
    /// A live card's activity (the web's `LiveActivity`). The phone counts
    /// `marks` into its own week (`WeekBars`); a pressed day lists its
    /// marks, else the first `latestCount`.
    public struct Activity: Decodable, Sendable, Equatable {
        public struct Mark: Decodable, Sendable, Equatable, Identifiable {
            /// `day-first`; its instant is what the week counts
            public let at: Moment
            /// "S02E03"
            public let code: String
            public let key: String
            public let title: String
            public var id: String { key }
        }

        public struct Show: Decodable, Sendable, Equatable {
            /// '' where TMDB has none
            public let backdrop: String
            public let logo: String
            public let title: String
        }

        public struct Spotlight: Decodable, Sendable, Equatable {
            public let at: Moment
            public let code: String
            public let episodeTitle: String?
        }

        public struct Words: Decodable, Sendable, Equatable {
            /// The list's label with no day pressed
            public let latest: String
            /// A pressed day's list: "Netflix marks on {day}"
            public let onDay: String
            /// The bars' group
            public let week: String

            public func onDay(_ label: String) -> String {
                onDay.replacing("{day}", with: label)
            }
        }

        /// The spotlight's overline: "Last watched"
        public let heading: String
        public let latestCount: Int
        /// Newest first, each once
        public let marks: [Mark]
        public let show: Show
        public let spotlight: Spotlight
        public let words: Words
    }

    /// Before the first sync: the newest entry the link read
    public struct Latest: Decodable, Sendable, Equatable {
        /// `at` style, "Watched ": "Watched today at 21:14"
        public let at: Moment
        public let episodeTitle: String?
        public let title: String
    }

    /// The titles this service's syncs won't match again, each with Forget
    public struct NotThisShow: Decodable, Sendable, Equatable {
        public struct Item: Decodable, Sendable, Equatable, Identifiable {
            /// When it was remembered, `day`
            public let at: Moment
            public let forgetLabel: String
            /// "“Task” isn’t Task (2025)"
            public let line: String
            /// What Forget sends back
            public let seriesId: Int
            public let title: String
            public var id: String { "\(seriesId)-\(title)" }
        }

        public struct Words: Decodable, Sendable, Equatable {
            public let forget: String
        }

        public let items: [Item]
        public let lede: String
        /// "Wrong series"
        public let title: String
        public let words: Words
    }

    public let activity: Activity?
    public let latest: Latest?
    public private(set) var notThisShow: NotThisShow?
    /// What the syncs couldn't settle ("To review"); nil with nothing to review
    public var review: ConnectionReview?

    /// Without one remembered title: Forget's row leaves before the server
    /// answers; the list goes once it's empty
    public func forgetting(seriesId: Int, title: String) -> ConnectionDetail {
        var next = self
        if let list = notThisShow {
            let items = list.items.filter { $0.seriesId != seriesId || $0.title != title }
            next.notThisShow = items.isEmpty ? nil : NotThisShow(items: items, lede: list.lede, title: list.title, words: list.words)
        }
        return next
    }

    public static func screen(_ service: String) -> Screen<ConnectionDetail> {
        Screen(key: "settings-connection-\(service)", path: "/api/app/me/connections/\(service)")
    }
}

/// Disconnect's answer: where the service stood in Your services when it
/// was also taken out (Undo sends it back), and the toast
public struct ConnectionDisconnected: Decodable, Sendable, Equatable {
    public struct Toast: Decodable, Sendable, Equatable {
        public let title: String
        /// Undo's label, only when there is something to undo
        public let undo: String?
    }

    public let removedAt: Int?
    public let toast: Toast
}
