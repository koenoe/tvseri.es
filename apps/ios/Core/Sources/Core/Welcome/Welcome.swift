import Foundation

/// `GET /api/app/welcome`: every word of the welcome after sign-up and the
/// member's starting point (`AppWelcomeSchema`). The server words each step,
/// answer and hint; the app keeps only its toolbar's own labels.
public struct Welcome: Decodable, Sendable, Equatable {
    public struct Head: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String

        public init(title: String, body: String) {
            self.title = title
            self.body = body
        }
    }

    public struct Actions: Decodable, Sendable, Equatable {
        public var back: String
        public var `continue`: String
        /// "Continue with {n}"
        public var continueWith: String
        public var done: String
        public var later: String
        public var skip: String
    }

    public struct Grid: Decodable, Sendable, Equatable {
        public var end: String
        /// "No series called “{q}”"
        public var noResults: String
        public var noResultsBody: String
        public var search: String
        public var showMore: String
    }

    public struct History: Decodable, Sendable, Equatable {
        public struct Link: Decodable, Sendable, Equatable {
            public var path: String
            public var subtitle: String
            public var title: String
        }

        public var title: String
        public var body: String
        /// The website's link: the app names no services.
        public var link: Link
    }

    public struct Intro: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String
        public var start: String
    }

    public struct Services: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String
        public var none: String
        /// "{n} picked"
        public var picked: String
    }

    public struct Username: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String
        /// Handles to offer with "Another one", in order.
        public var alternatives: [String]
        public var another: String
        public var current: String
        public var rules: String
    }

    public struct Tab: Decodable, Sendable, Equatable, Identifiable {
        public var label: String
        public var list: WelcomeList

        public var id: String { list.rawValue }
    }

    public struct Watched: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String
        public var allOfIt: String
        /// A series picked on Watching, shown held on Watched: "Watching · {label}"
        public var onWatching: String
        /// "How far did you get?"
        public var question: String
        public var seasonNote: String
        public var tabs: [Tab]
        /// "Up to season {n}"
        public var upToSeason: String

        private enum CodingKeys: String, CodingKey {
            case title, body, allOfIt, onWatching, question, seasonNote, tabs, upToSeason
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            title = try c.decode(String.self, forKey: .title)
            body = try c.decode(String.self, forKey: .body)
            allOfIt = try c.decode(String.self, forKey: .allOfIt)
            onWatching = try c.decodeIfPresent(String.self, forKey: .onWatching) ?? "Watching · {label}"
            question = try c.decode(String.self, forKey: .question)
            seasonNote = try c.decode(String.self, forKey: .seasonNote)
            // A list this build can't ask for is left out of the tabs.
            tabs = try c.decode([Tab].self, forKey: .tabs).filter { $0.list != .unknown }
            upToSeason = try c.decode(String.self, forKey: .upToSeason)
        }
    }

    public struct Answers: Decodable, Sendable, Equatable {
        public var seenAll: String
        public var started: String
        public var upTo: String
        public var watchlist: String
    }

    public struct Watching: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String
        public var answers: Answers
        /// "You can add dates later in your watch history."
        public var datesLater: String
        /// "Not out yet: {premiere}. It goes on your calendar."
        public var notOut: String
        public var question: String
        public var upTo: Head
    }

    public var actions: Actions
    public var grid: Grid
    public var history: History
    public var intro: Intro
    public var services: Services
    public var setup: AppSetup?
    /// The flow's order, the parts this build draws: a step it doesn't know
    /// is left out.
    public var steps: [SetupPart]
    /// Today's top series where the member is.
    public var top: WelcomeTop?
    public var username: Username
    public var watched: Watched
    public var watching: Watching

    private enum CodingKeys: String, CodingKey {
        case actions, grid, history, intro, services, setup, steps, top, username, watched, watching
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        actions = try c.decode(Actions.self, forKey: .actions)
        grid = try c.decode(Grid.self, forKey: .grid)
        history = try c.decode(History.self, forKey: .history)
        intro = try c.decode(Intro.self, forKey: .intro)
        services = try c.decode(Services.self, forKey: .services)
        setup = c.section(AppSetup.self, forKey: .setup)
        steps = try c.decode([SetupPart].self, forKey: .steps).filter { $0 != .unknown }
        top = c.section(WelcomeTop.self, forKey: .top)
        username = try c.decode(Username.self, forKey: .username)
        watched = try c.decode(Watched.self, forKey: .watched)
        watching = try c.decode(Watching.self, forKey: .watching)
    }
}

extension Welcome {
    /// Fills the server's `{key}` placeholders (the web's `fill`).
    public static func fill(_ text: String, _ values: KeyValuePairs<String, String>) -> String {
        values.reduce(text) { $0.replacing("{\($1.key)}", with: $1.value) }
    }

    /// Cuts an overview cleanly after a whole sentence once it passes `max`
    /// characters (always keeping the first sentence), matching web `card.ts`'s
    /// `excerpt()` so the focus card never slices mid-word with `...`.
    public static func excerpt(_ text: String, max: Int = 210) -> String {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return "" }
        let regex = /[^.!?]+[.!?]+(?:\s+|$)/
        let sentences = trimmed.matches(of: regex).map { String(trimmed[$0.range]) }
        guard !sentences.isEmpty else { return trimmed }
        var out = ""
        for sentence in sentences {
            if !out.isEmpty, (out + sentence).trimmingCharacters(in: .whitespacesAndNewlines).count > max {
                break
            }
            out += sentence
        }
        return out.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

extension Screen where Value == Welcome {
    public static let welcome = Screen(key: "welcome", path: "/api/app/welcome")
}

extension Screen where Value == WelcomeSuggestions {
    /// One page of a step's grid. Only the first page of a list is kept on
    /// the device; later pages are merged into it.
    public static func welcomeSuggestions(_ list: WelcomeList, page: Int = 1) -> Screen {
        Screen(
            key: "welcome-\(list.rawValue)-\(page)",
            path: "/api/app/welcome/suggestions",
            query: ["list": list.rawValue, "page": String(page)],
            persists: page == 1
        )
    }

    /// A search over every series, for both grids.
    public static func welcomeSearch(_ query: String) -> Screen {
        Screen(
            key: "welcome-search-\(query)",
            path: "/api/app/welcome/suggestions",
            query: ["q": query],
            persists: false
        )
    }
}

extension Screen where Value == WelcomeStates {
    public static func welcomeStates(_ ids: [Int]) -> Screen {
        let list = ids.map(String.init).joined(separator: ",")
        return Screen(
            key: "welcome-states-\(list)",
            path: "/api/app/welcome/states",
            query: ["ids": list],
            persists: false
        )
    }
}
