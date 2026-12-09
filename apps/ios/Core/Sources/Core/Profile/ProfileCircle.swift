import Foundation

/// Social relationship tab filter (`followers` or `following`).
public enum ProfileSocialKind: String, Sendable, CaseIterable, Hashable, Identifiable {
    case following
    case followers

    public var id: Self { self }

    public var label: String {
        switch self {
        case .following: "Following"
        case .followers: "Followers"
        }
    }
}

/// `GET /api/app/u/[username]/social/[type]`: Paginated social member rows.
public struct ProfileSocialPage: Decodable, Sendable, Equatable {
    public struct Person: Decodable, Sendable, Equatable, Identifiable {
        public var id: String
        public var isFollower: Bool
        public var isFollowing: Bool
        public var isMe: Bool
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
        public var username: String
        public var watching: WatchingNow?
    }

    public var capped: Bool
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
