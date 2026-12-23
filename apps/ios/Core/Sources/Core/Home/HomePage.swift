/// One row of Home's page: a section both plans share, or one of the
/// member's own rows that `/home/me` sends beside its `sections`.
public enum HomePageRow: Identifiable, Sendable, Equatable {
    case section(Home.Section)
    case becauseYouWatched(HomeMe.BecauseYouWatched)
    case moreGenre(HomeMe.MoreGenre)

    public var id: String {
        switch self {
        case let .section(section): section.kind.rawValue
        case .becauseYouWatched: "because-you-watched"
        case .moreGenre: "more-genre"
        }
    }

    /// The page in the web's order (`HOME_SLOTS`): the server's order for
    /// `sections`, Because you watched above What to binge and More {genre}
    /// above What's on. Either stands above the first row that comes after
    /// it, so a day without its neighbour moves nothing else.
    public static func page(_ sections: [Home.Section], me: HomeMe?) -> [HomePageRow] {
        var rows = sections.map(HomePageRow.section)
        func insert(_ row: HomePageRow, above later: Set<Home.Kind>) {
            let place = rows.firstIndex { if case let .section(section) = $0 { later.contains(section.kind) } else { false } }
            rows.insert(row, at: place ?? rows.endIndex)
        }
        if let because = me?.becauseYouWatched {
            insert(.becauseYouWatched(because), above: [.bingeWall, .premieres, .stills, .countdown, .whatsOn])
        }
        if let more = me?.moreGenre {
            insert(.moreGenre(more), above: [.whatsOn])
        }
        return rows
    }
}
