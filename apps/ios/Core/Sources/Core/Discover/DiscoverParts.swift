import Foundation

/// A Discover landing's kind, as its web path names it (`/genre/crime`).
/// One a later server adds is `unknown`: whatever leads to it is left out.
public enum LandingKind: String, OpenEnum, CaseIterable {
    case country, decade, duration, genre, language, network, theme
    case unknown

    /// The kinds with an index of every landing (`/country`): "All
    /// countries", "Before 1990", Network's "All".
    public var hasIndex: Bool {
        switch self {
        case .country, .decade, .language, .network: true
        case .duration, .genre, .theme, .unknown: false
        }
    }
}

/// Where a tile, chip or card goes: a landing, or with no slug its kind's
/// index.
public struct LandingTarget: Decodable, Sendable, Hashable {
    public var kind: LandingKind
    public var slug: String?

    public init(kind: LandingKind, slug: String?) {
        self.kind = kind
        self.slug = slug
    }

    /// Whether this build has a page for it: a known kind's landing, or the
    /// index of a kind that has one.
    public var opens: Bool {
        guard kind != .unknown else { return false }
        if let slug { return !slug.isEmpty }
        return kind.hasIndex
    }
}

/// A series as a Discover row, grid or card draws it.
public struct DiscoverShow: Decodable, Sendable, Equatable, Identifiable {
    public var id: Int
    /// TMDB's poster URL, '' without one (its placeholder art draws).
    public var poster: String
    public var title: String
    /// "2019", '' when unknown.
    public var year: String

    public init(id: Int, poster: String, title: String, year: String) {
        self.id = id
        self.poster = poster
        self.title = title
        self.year = year
    }
}

/// A network's logo: white where `silhouette`, else on a light chip.
public struct Wordmark: Decodable, Sendable, Equatable {
    /// Width / height, so its box is held before it loads.
    public var ratio: Double
    public var silhouette: Bool
    public var src: String
}

/// One item of a meta line: the icon the server names and its words.
public struct DiscoverMetaItem: Decodable, Sendable, Equatable {
    public var icon: AppIcon
    public var text: String

    public init(icon: AppIcon, text: String) {
        self.icon = icon
        self.text = text
    }
}

/// A landing's link chip (a theme, a sub-genre) or an index's entry.
public struct LandingChip: Decodable, Sendable, Equatable, Identifiable {
    public var label: String
    public var target: LandingTarget

    public var id: LandingTarget { target }

    public init(label: String, target: LandingTarget) {
        self.label = label
        self.target = target
    }
}

extension Array where Element == LandingChip {
    /// The chips this build can open.
    var opening: [LandingChip] { filter(\.target.opens) }
}
