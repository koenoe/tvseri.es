import Foundation

/// `GET /api/app/welcome`: every word of the welcome after sign-up and the
/// member's starting point (`AppWelcomeSchema`). The server words each step,
/// answer and hint; the app keeps only its toolbar's own labels.
public struct Welcome: Decodable, Sendable, Equatable {
    public struct Actions: Decodable, Sendable, Equatable {
        public var back: String
        public var `continue`: String
        /// "Continue with {n}"
        public var continueWith: String
        public var done: String
        /// "Done for now": the last step's primary with nothing connected.
        public var doneForNow: String
        /// "Skip & finish": ends the welcome for good without connecting.
        public var finishWithoutConnecting: String
        public var later: String
        /// Over the steps while the device is offline.
        public var offline: String
        public var skip: String
        /// "Step {n} of {total}": the indicator's label, for VoiceOver.
        public var step: String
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
        /// "On your profile so far · {n}": the rail of what the steps picked.
        public var onProfile: String
    }

    /// Where the member is (`code`, ISO 3166-1 alpha-2: what the
    /// suggestions are asked for) and the services step's region line.
    public struct Region: Decodable, Sendable, Equatable {
        /// After a region switch left picked services out: `{services}`, `{country}`.
        public struct Dropped: Decodable, Sendable, Equatable {
            public var one: String
            public var many: String
        }

        public var change: String
        /// "Change region, currently {country}", for VoiceOver.
        public var changeLabel: String
        public var code: String
        public var dropped: Dropped
        public var failed: String
        /// `{origin}` in `line` when the member chose the region.
        public var fromAccount: String
        /// `{origin}` in `line` when the region was guessed.
        public var fromDevice: String
        /// "Services in {country} · {origin}"
        public var line: String
        /// The picker's title when the region has no services of its own.
        public var popular: String
    }

    /// A grid's search and loading, as it goes.
    public struct Search: Decodable, Sendable, Equatable {
        public var error: String
        public var errorBody: String
        /// Show more failed.
        public var moreFailed: String
        public var offline: String
        public var offlineBody: String
        /// "1 result": one search result.
        public var result: String
        /// "{n} results": any other count.
        public var results: String
        public var retry: String
        public var searching: String
        public var suggestionsFailed: String
    }

    /// A tile's state worded, for the app's own optimistic states: the
    /// answers a press can leave (every other state comes worded in its tile).
    public struct States: Decodable, Sendable, Equatable {
        /// "Up to {code}" (S02E05)
        public var upTo: String
        /// "Up to S{n}": a season stop.
        public var upToSeason: String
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
        /// The profile preview's line, parts joined with " · " (`{n}` each).
        public struct Picked: Decodable, Sendable, Equatable {
            public var caughtUp: String
            public var watching: String
            public var watchlist: String
        }

        public var title: String
        public var body: String
        /// "tvseri.es/u/": before the field, the profile's address.
        public var address: String
        /// Handles to offer with "Another one", in order.
        public var alternatives: [String]
        public var another: String
        public var current: String
        /// The profile preview before anything is picked.
        public var nothingPicked: String
        public var picked: Picked
        public var rules: String
        /// Someone took the handle between the check and the save.
        public var taken: String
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
        /// "Pick a season": when the seasons don't fit as buttons.
        public var pickSeason: String
        /// "How far did you get?"
        public var question: String
        /// "Season {n}": a season's button in the card.
        public var season: String
        public var seasonNote: String
        /// "{title}: seen up to a season": a tile's season button, for VoiceOver.
        public var seasons: String
        /// "Goes on your Stopped shelf. Still watching? Add it in the step
        /// before.": under the stops.
        public var stopNote: String
        /// "Stopped after {label}": a season stop ("S4"), and a stopped
        /// series' tile.
        public var stoppedAfter: String
        /// "Stopped part way…": a one-season series' stop, which opens the
        /// episode picker (`WelcomeAnswer.picksEpisode`).
        public var stoppedPartWay: String
        public var tabs: [Tab]

        private enum CodingKeys: String, CodingKey {
            case title, body, allOfIt, onWatching, pickSeason, question, season, seasonNote, seasons, stopNote, stoppedAfter, stoppedPartWay, tabs
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            title = try c.decode(String.self, forKey: .title)
            body = try c.decode(String.self, forKey: .body)
            allOfIt = try c.decode(String.self, forKey: .allOfIt)
            onWatching = try c.decode(String.self, forKey: .onWatching)
            pickSeason = try c.decode(String.self, forKey: .pickSeason)
            question = try c.decode(String.self, forKey: .question)
            season = try c.decode(String.self, forKey: .season)
            seasonNote = try c.decode(String.self, forKey: .seasonNote)
            seasons = try c.decode(String.self, forKey: .seasons)
            stopNote = try c.decode(String.self, forKey: .stopNote)
            stoppedAfter = try c.decode(String.self, forKey: .stoppedAfter)
            stoppedPartWay = try c.decode(String.self, forKey: .stoppedPartWay)
            // A list this build can't ask for is left out of the tabs.
            tabs = try c.decode([Tab].self, forKey: .tabs).filter { $0.list != .unknown }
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
        /// A series that counts on Watched, shown held on Watching: "Watched · {label}"
        public var onWatched: String
        public var question: String
        public var upTo: UpTo

        private enum CodingKeys: String, CodingKey {
            case title, body, answers, datesLater, notOut, onWatched, question, upTo
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            title = try c.decode(String.self, forKey: .title)
            body = try c.decode(String.self, forKey: .body)
            answers = try c.decode(Answers.self, forKey: .answers)
            datesLater = try c.decode(String.self, forKey: .datesLater)
            notOut = try c.decode(String.self, forKey: .notOut)
            onWatched = try c.decode(String.self, forKey: .onWatched)
            question = try c.decode(String.self, forKey: .question)
            upTo = try c.decode(UpTo.self, forKey: .upTo)
        }
    }

    /// The up-to picker's words.
    public struct UpTo: Decodable, Sendable, Equatable {
        public var title: String
        public var body: String
        /// The season's episodes didn't load.
        public var failed: String
        /// "E{n} isn’t out yet; …": under the chips.
        public var notOut: String
        /// "E{n} is out {date}; …": `{date}` like "Dec 18".
        public var outOn: String
    }

    public var actions: Actions
    public var grid: Grid
    public var history: History
    public var intro: Intro
    public var region: Region
    public var search: Search
    public var services: Services
    public var setup: AppSetup?
    public var states: States
    /// The flow's order, the parts this build draws: a step it doesn't know
    /// is left out.
    public var steps: [SetupPart]
    /// Today's top series where the member is.
    public var top: WelcomeTop?
    public var username: Username
    public var watched: Watched
    public var watching: Watching

    private enum CodingKeys: String, CodingKey {
        case actions, grid, history, intro, region, search, services, setup, states, steps, top, username, watched, watching
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        actions = try c.decode(Actions.self, forKey: .actions)
        grid = try c.decode(Grid.self, forKey: .grid)
        history = try c.decode(History.self, forKey: .history)
        intro = try c.decode(Intro.self, forKey: .intro)
        region = try c.decode(Region.self, forKey: .region)
        search = try c.decode(Search.self, forKey: .search)
        services = try c.decode(Services.self, forKey: .services)
        setup = c.section(AppSetup.self, forKey: .setup)
        states = try c.decode(States.self, forKey: .states)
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

    /// A picked tile's words (`WelcomeTileWords`) around its state's label.
    public func words(_ words: WelcomeTileWords, label: String) -> String {
        let template = switch words {
        case .label: "{label}"
        case .onWatched: watching.onWatched
        case .onWatching: watched.onWatching
        }
        return Self.fill(template, ["label": label])
    }

    /// A season stop's words: "Stopped after S4" (the web's `S${n}`).
    public func stoppedAfter(season: Int) -> String {
        Self.fill(watched.stoppedAfter, ["label": "S\(season)"])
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
    /// One page of a step's grid for `catalogue`: public, asked without the
    /// member's token so the CDN keeps one answer per region and services.
    /// Its tiles carry no states (`welcomeStates`). Only the first page of
    /// a list is kept on the device; later pages are merged into it.
    public static func welcomeSuggestions(_ list: WelcomeList, page: Int = 1, catalogue: WelcomeCatalogue) -> Screen {
        var query = [
            URLQueryItem(name: "list", value: list.rawValue),
            URLQueryItem(name: "page", value: String(page)),
            URLQueryItem(name: "region", value: catalogue.region),
        ]
        let services = list.readsServices ? catalogue.servicesQuery : nil
        if let services {
            query.append(URLQueryItem(name: "services", value: services))
        }
        return Screen(
            key: "welcome-\(list.rawValue)-\(page)-\(catalogue.region)-\(services ?? "")",
            path: "/api/app/welcome/suggestions",
            access: .public,
            queryItems: query,
            persists: page == 1
        )
    }

    /// A search over every series, for both grids: public, and asked by
    /// its words alone, the same answer in every region and for any services.
    public static func welcomeSearch(_ query: String) -> Screen {
        Screen(
            key: "welcome-search-\(query)",
            path: "/api/app/welcome/suggestions",
            access: .public,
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
