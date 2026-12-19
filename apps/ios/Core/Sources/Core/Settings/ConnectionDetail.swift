import Foundation

/// A pass page's detail (`GET /api/app/me/connections/:service`), beside
/// the page's card: once the first sync landed, its latest marks; before
/// it, the newest entry the link read; the titles a sync won't match again
/// and To review.
public struct ConnectionDetail: Decodable, Sendable, Equatable {
    /// A live pass's latest marks (spec §1.3). Last watched and the week
    /// ride on the pass's card.
    public struct Activity: Decodable, Sendable, Equatable {
        public struct Mark: Decodable, Sendable, Equatable, Identifiable {
            /// `day-first`; its instant is what the week counts
            public let at: Moment
            /// "S02E03"
            public let code: String
            /// Nil where the service named none, and on older marks
            public let episodeTitle: String?
            public let key: String
            public let poster: String?
            public let seriesId: Int
            public let title: String
            public var id: String { key }
        }

        public struct Words: Decodable, Sendable, Equatable {
            /// The marks under a pass, without the one it shows: "Earlier"
            public let earlier: String
            /// The marks' header: "Latest Netflix marks"
            public let latest: String
            public let showMore: String
        }

        /// Newest first, each once
        public let marks: [Mark]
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

    public var activity: Activity?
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

    /// Forget was refused: its row back where it stood in `before`, and only
    /// that one; what the member changed since stays
    public func restoring(_ item: NotThisShow.Item, from before: ConnectionDetail) -> ConnectionDetail {
        guard let list = before.notThisShow else { return self }
        let held = notThisShow?.items ?? []
        var next = self
        next.notThisShow = NotThisShow(items: list.items.filter { $0 == item || held.contains($0) }, lede: list.lede, title: list.title, words: list.words)
        return next
    }

    /// A read that a write overtook: its news, with the lists as the member
    /// has them now
    public func keepingLists(of held: ConnectionDetail) -> ConnectionDetail {
        var next = self
        next.notThisShow = held.notThisShow
        next.review = held.review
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
