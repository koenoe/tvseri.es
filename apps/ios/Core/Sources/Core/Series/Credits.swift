/// `GET /api/app/series/:id/credits`: the cast and crew sheet, everyone once
/// per section: the cast, then the crew in IMDb's sections.
public struct Credits: Decodable, Sendable, Equatable {
    public struct Section: Decodable, Sendable, Equatable {
        public var people: [Person]
        /// "Created by", "Directed by", "Music by".
        public var title: String
    }

    public var cast: [Person]
    /// "57 people".
    public var count: String
    public var crew: [Section]
}

extension Screen where Value == Credits {
    public static func credits(of series: Int) -> Screen {
        Screen(key: "series-\(series)-credits", path: "/api/app/series/\(series)/credits", access: .public)
    }
}
