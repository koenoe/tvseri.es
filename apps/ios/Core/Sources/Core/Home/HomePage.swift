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
    /// `sections`, Because you watched above What to binge (or the first row
    /// after it, on a day without) and More {genre} last.
    public static func page(_ sections: [Home.Section], me: HomeMe?) -> [HomePageRow] {
        var rows = sections.map(HomePageRow.section)
        if let because = me?.becauseYouWatched {
            let below: Set<Home.Kind> = [.bingeWall, .premieres, .stills, .countdown]
            let place = sections.firstIndex { below.contains($0.kind) }
            rows.insert(.becauseYouWatched(because), at: place ?? rows.endIndex)
        }
        if let more = me?.moreGenre {
            rows.append(.moreGenre(more))
        }
        return rows
    }
}
