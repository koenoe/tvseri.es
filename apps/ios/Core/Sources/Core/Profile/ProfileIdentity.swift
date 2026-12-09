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
}
