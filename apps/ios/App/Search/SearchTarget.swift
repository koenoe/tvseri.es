import Core

/// What a press in Search opens. A series carries what Recent keeps of it.
enum SearchTarget {
    case series(id: Int, title: String, poster: String, year: String, hasAired: Bool)
    case person(PersonRoute)
    case member(String)

    static func series(_ item: SearchResults.SeriesResult) -> SearchTarget {
        .series(id: item.id, title: item.title, poster: item.poster, year: item.year, hasAired: item.inferredHasAired())
    }

    static func person(_ item: SearchResults.PersonResult) -> SearchTarget {
        .person(PersonRoute(id: item.id, name: item.name))
    }

    init(_ top: SearchSession.Top) {
        self = switch top {
        case let .series(item): .series(item)
        case let .person(item): .person(item)
        case let .member(item): .member(item.username)
        }
    }
}
