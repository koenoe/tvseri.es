import Foundation

/// Social relationship tab filter (`followers` or `following`).
public enum ProfileSocialKind: String, Sendable, Hashable {
    case following
    case followers
}

/// `GET /api/app/u/[username]/social/[type]`: Paginated social member rows.
public struct ProfileSocialPage: Decodable, Sendable, Equatable {
    public struct Person: Decodable, Sendable, Equatable, Identifiable {
        public var id: String
        public var isFollower: Bool
        public var isFollowing: Bool
        public var isMe: Bool
        /// From the viewer's side: "It’s you", "Follows you"; none for most.
        public var tags: [String]
        public var username: String
        public var watching: ProfileCircle.WatchingNow?
    }

    public var items: [Person]
    public var nextCursor: String?
}

/// `GET /api/app/u/[username]/circle`: Owner or visitor Circle / followers & following overview.
public struct ProfileCircle: Decodable, Sendable, Equatable {
    public enum Kind: String, OpenEnum {
        case owner
        case visitor
        case unknown
    }

    public struct WatchingNow: Decodable, Sendable, Equatable {
        public var seriesId: Int
        public var slug: String
        public var title: String
    }

    public struct OwnerRow: Decodable, Sendable, Equatable, Identifiable {
        public var following: Bool
        public var followsYou: Bool
        public var id: String
        public var level: SeriesMe.TasteLevel?
        public var levelWord: String?
        public var proofLine: String
        public var sharedCount: Int
        /// "34 shared series", the count beside the level.
        public var sharedLine: String
        /// "Follows you" on a mutual follow you follow; none for most.
        public var tags: [String]
        public var username: String
        public var watching: WatchingNow?
    }

    /// One list of the Circle (who they follow, who follows them), in words.
    public struct ListCopy: Decodable, Sendable, Equatable {
        public struct Empty: Decodable, Sendable, Equatable {
            /// Under the title ("Follow someone from their profile; …"); nil for none.
            public var line: String?
            public var title: String
        }

        /// The count beside the title; nil when it didn't load.
        public var count: Int?
        /// What an empty list draws; nil for a list left out instead.
        public var empty: Empty?
        /// "You follow", "Follows you", "juno follows", "Follows juno".
        public var title: String
    }

    /// The page's words, as the web's Circle page draws them.
    public struct Copy: Decodable, Sendable, Equatable {
        public struct MatchKey: Decodable, Sendable, Equatable {
            public var text: String
            public var title: String
        }

        /// "Showing your 100 most recent follows" under a capped list.
        public var capped: String?
        /// "8 following · 6 followers"; nil when the counts didn't load.
        public var counts: String?
        /// The line under the title; nil for none.
        public var description: String?
        /// Nil: the section is left out (your own, nobody to follow back).
        public var followers: ListCopy?
        public var following: ListCopy
        /// How a match is made: your own Circle while you follow someone.
        public var matchKey: MatchKey?
        /// "Circle", "juno’s circle".
        public var title: String
    }

    public var capped: Bool
    public var copy: Copy
    public var followerCount: Int
    public var followingCount: Int
    public var isOwner: Bool
    public var kind: Kind
    public var ownerFollowers: [OwnerRow]
    public var ownerFollowing: [OwnerRow]
    public var username: String
    public var visitorFollowers: ProfileSocialPage?
    public var visitorFollowing: ProfileSocialPage?
}
