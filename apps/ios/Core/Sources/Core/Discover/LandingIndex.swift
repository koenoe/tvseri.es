import Foundation

/// `GET /api/app/discover/[kind]`: a kind's index (`/country`): its name,
/// how many, a chip per landing and its end card.
public struct LandingIndex: Decodable, Sendable, Equatable {
    public var kind: LandingKind
    /// `#rrggbb`: every index's ground.
    public var ground: String
    public var title: String
    /// "24 countries"; nil while the list couldn't be read.
    public var meta: DiscoverMetaItem?
    /// The list couldn't be read: no chips.
    public var failed: Bool
    public var chips: [LandingChip]
    public var end: End

    public struct End: Decodable, Sendable, Equatable {
        public var line: String
        public var title: String
    }

    private enum CodingKeys: String, CodingKey {
        case kind, ground, title, meta, failed, chips, end
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        kind = try c.decode(LandingKind.self, forKey: .kind)
        ground = try c.decodeIfPresent(String.self, forKey: .ground) ?? ""
        title = try c.decode(String.self, forKey: .title)
        meta = try c.decodeIfPresent(DiscoverMetaItem.self, forKey: .meta)
        failed = try c.decode(Bool.self, forKey: .failed)
        chips = try c.decode(Lossy<LandingChip>.self, forKey: .chips).elements.opening
        end = try c.decode(End.self, forKey: .end)
    }
}

extension Screen where Value == LandingIndex {
    public static func landingIndex(_ kind: LandingKind) -> Screen {
        Screen(key: "landing-index-\(kind.rawValue)", path: "/api/app/discover/\(kind.rawValue)", access: .public)
    }
}
