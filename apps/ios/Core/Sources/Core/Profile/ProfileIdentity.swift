import Foundation

/// A streaming service icon displayed in the member's profile header ("Watches on").
public struct ProfileProviderIcon: Decodable, Sendable, Equatable, Hashable {
    public var logo: String
    public var name: String

    public init(logo: String, name: String) {
        self.logo = logo
        self.name = name
    }
}

/// How a visitor relates to a series shown on someone else's profile.
public enum ProfileRelationKind: String, OpenEnum {
    case bothLove = "both-love"
    case bothStopped = "both-stopped"
    case new
    case seen
    case watching
    case watchlist
    case unknown
}

/// Labelled visitor relation pill for a library tile or favourite slice.
public struct ProfileRelationBadge: Decodable, Sendable, Equatable {
    public var kind: ProfileRelationKind
    public var label: String

    public init(kind: ProfileRelationKind, label: String) {
        self.kind = kind
        self.label = label
    }
}

/// Public + viewer-relative profile header summary shared across Profile Overview,
/// Library, Calendar, History, Circle, and Stats.
public struct ProfileIdentity: Decodable, Sendable, Equatable {
    /// The counts' read failed: they're 0, and the page says they're
    /// unavailable rather than "No episodes yet".
    public var countsFailed: Bool
    public var createdAt: String
    public var episodesCount: Int
    public var finishedCount: Int
    public var followersCount: Int
    public var following: Bool?
    public var followingCount: Int
    public var followsYou: Bool
    public var id: String
    public var isDayZero: Bool
    public var isOwner: Bool
    public var username: String
    public var watchesOn: [ProfileProviderIcon]
    public var watchesOnExtra: Int

    public init(
        countsFailed: Bool = false,
        createdAt: String,
        episodesCount: Int,
        finishedCount: Int,
        followersCount: Int,
        following: Bool?,
        followingCount: Int,
        followsYou: Bool,
        id: String,
        isDayZero: Bool,
        isOwner: Bool,
        username: String,
        watchesOn: [ProfileProviderIcon],
        watchesOnExtra: Int
    ) {
        self.countsFailed = countsFailed
        self.createdAt = createdAt
        self.episodesCount = episodesCount
        self.finishedCount = finishedCount
        self.followersCount = followersCount
        self.following = following
        self.followingCount = followingCount
        self.followsYou = followsYou
        self.id = id
        self.isDayZero = isDayZero
        self.isOwner = isOwner
        self.username = username
        self.watchesOn = watchesOn
        self.watchesOnExtra = watchesOnExtra
    }

    private enum CodingKeys: String, CodingKey {
        case countsFailed, createdAt, episodesCount, finishedCount, followersCount, following, followingCount
        case followsYou, id, isDayZero, isOwner, username, watchesOn, watchesOnExtra
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        // Absent from an API before the flag: counted.
        countsFailed = try c.decodeIfPresent(Bool.self, forKey: .countsFailed) ?? false
        createdAt = try c.decode(String.self, forKey: .createdAt)
        episodesCount = try c.decode(Int.self, forKey: .episodesCount)
        finishedCount = try c.decode(Int.self, forKey: .finishedCount)
        followersCount = try c.decode(Int.self, forKey: .followersCount)
        following = try c.decodeIfPresent(Bool.self, forKey: .following)
        followingCount = try c.decode(Int.self, forKey: .followingCount)
        followsYou = try c.decode(Bool.self, forKey: .followsYou)
        id = try c.decode(String.self, forKey: .id)
        isDayZero = try c.decode(Bool.self, forKey: .isDayZero)
        isOwner = try c.decode(Bool.self, forKey: .isOwner)
        username = try c.decode(String.self, forKey: .username)
        watchesOn = try c.decode([ProfileProviderIcon].self, forKey: .watchesOn)
        watchesOnExtra = try c.decode(Int.self, forKey: .watchesOnExtra)
    }
}

extension ProfileIdentity {
    /// Whether the counts were read: false draws "Counts unavailable right
    /// now" in their place (the web's `IdentityMeta`), never zeros.
    public var countsShown: Bool { !countsFailed }

    /// Settings' episodes fact: "4,812 episodes", "No episodes yet", or
    /// "Counts unavailable right now" when they didn't read.
    public var episodesFact: String {
        countsFailed ? "Counts unavailable right now" : Self.episodes(episodesCount)
    }

    /// "4,812 episodes", "1 episode", "No episodes yet".
    public static func episodes(_ count: Int) -> String {
        count == 0 ? "No episodes yet" : "\(count.formatted()) \(count == 1 ? "episode" : "episodes")"
    }
}
