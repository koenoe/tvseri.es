import Foundation


/// `GET /api/app/search?q=`: the web overlay's results as words.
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
        guard let results = try? JSONDecoder().decode(SearchResults.self, from: response.body) else {
            throw .undecodable
        }
        return results
    }
}
