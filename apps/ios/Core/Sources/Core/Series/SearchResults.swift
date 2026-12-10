import Foundation


/// `GET /api/app/search?q=`: the web overlay's results as words.
public struct SearchResults: Decodable, Sendable, Equatable {
    /// The block holding the best match, drawn first.
    public enum First: String, OpenEnum {
        case people, series, unknown
    }

    public struct SeriesResult: Decodable, Sendable, Equatable, Identifiable {
        public var hasAired: Bool?
        public var id: Int
        public var poster: String
        public var title: String
        /// The first air year, '' when unknown.
        public var year: String

        private enum CodingKeys: String, CodingKey {
            case hasAired, id, poster, title, year
        }

        public init(id: Int, poster: String, title: String, year: String, hasAired: Bool? = nil) {
            self.hasAired = hasAired
            self.id = id
            self.poster = poster
            self.title = title
            self.year = year
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            hasAired = try c.decodeIfPresent(Bool.self, forKey: .hasAired)
            id = try c.decode(Int.self, forKey: .id)
            poster = try c.decode(String.self, forKey: .poster)
            title = try c.decode(String.self, forKey: .title)
            year = try c.decode(String.self, forKey: .year)
        }

        public func inferredHasAired(now: Date = .now) -> Bool {
            if let hasAired { return hasAired }
            if let releaseYear = Int(year), releaseYear > Calendar.current.component(.year, from: now) {
                return false
            }
            return true
        }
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

    public init(
        first: First,
        people: [PersonResult],
        query: String,
        series: [SeriesResult],
        status: String?
    ) {
        self.first = first
        self.people = people
        self.query = query
        self.series = series
        self.status = status
    }
}

/// `GET /api/app/search/me?q=`: the signed-in overlay for Search.
public struct SearchMe: Decodable, Sendable, Equatable {
    public struct MemberResult: Decodable, Sendable, Equatable, Identifiable {
        public var id: String
        public var username: String
    }

    public var members: [MemberResult]
    public var watchedIds: [Int]

    public init(members: [MemberResult] = [], watchedIds: [Int] = []) {
        self.members = members
        self.watchedIds = watchedIds
    }
}

extension AppModel {
    /// One query's results, asked as anyone (search is public) and kept
    /// nowhere: unlike a screen's, a query's last answer isn't worth painting.
    public func search(_ query: String) async throws(LoadError) -> SearchResults {
        let response: APIResponse
        do {
            response = try await services.client.get("/api/app/search", query: ["q": query], access: .public)
        } catch {
            await handle(error)
            throw .api(error)
        }
        guard let results = try? await decodeOffMain(SearchResults.self, from: response.body).get() else {
            throw .undecodable
        }
        return results
    }

    /// Signed-in Search overlay: exact `@handle` members and watched series ids.
    public func searchMe(_ query: String) async throws(LoadError) -> SearchMe {
        let response: APIResponse
        do {
            response = try await services.client.get("/api/app/search/me", query: ["q": query])
        } catch {
            await handle(error)
            throw .api(error)
        }
        guard let results = try? await decodeOffMain(SearchMe.self, from: response.body).get() else {
            throw .undecodable
        }
        return results
    }
}
