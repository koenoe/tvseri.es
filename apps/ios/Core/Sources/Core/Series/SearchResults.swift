/// `GET /api/app/search?q=`: the web overlay's results as words. Decoded and
/// tested now; the search sheet draws them in a later slice.
public struct SearchResults: Decodable, Sendable, Equatable {
    /// The block holding the best match, drawn first.
    public enum First: String, OpenEnum {
        case people, series, unknown
    }

    public struct SeriesResult: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        public var poster: String
        public var title: String
        /// The first air year, '' when unknown.
        public var year: String
    }

    public struct PersonResult: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        public var image: String
        /// "Breaking Bad, Isle of Dogs", '' without any.
        public var knownFor: String
        public var name: String
        public var role: String
    }

    public var first: First
    public var people: [PersonResult]
    /// The query as the server searched it, '' for none.
    public var query: String
    public var series: [SeriesResult]
    /// "Nothing for “zzz”"; nil with results or without a query.
    public var status: String?
}
