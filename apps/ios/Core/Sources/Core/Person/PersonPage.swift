/// `GET /api/app/person/:id`: the person page as it is for everyone, in the
/// web page's words. Each section carries its own state, so Known for,
/// Career, Series, Collaborators and Awards fail alone, as the web's
/// `GuardedSection`; a section this build can't read is a failed one.
public struct PersonPage: Decodable, Sendable, Equatable {
    /// Whether a section has something to draw.
    public enum PartState: String, OpenEnum {
        /// Nothing to say (no TV credits, no awards): the section is left out.
        case absent
        /// Its read failed: the section's failed card over its ghost.
        case failed
        case ok
        /// A state a later server added: drawn as absent.
        case unknown
    }

    public var awards: Awards
    /// '' without one: the section is left out.
    public var biography: String
    public var career: Career
    public var collaborators: Collaborators
    /// Up to three: born (age), birthplace, occupation.
    public var facts: [Fact]
    public var family: Family
    public var id: Int
    /// TMDB's profile URL, '' without one.
    public var image: String
    public var knownFor: KnownFor
    /// "1937 – 2015" when the person died.
    public var lifeYears: String?
    public var links: Links
    public var name: String
    /// The longest word's width in em when it's over 4.5 (the web's
    /// `nameFit`): the name shrinks so that word fits the column.
    public var nameFit: Double?
    /// The person's page on the website: Share.
    public var path: String
    public var series: SeriesList

    private enum CodingKeys: String, CodingKey {
        case awards, biography, career, collaborators, facts, family, id, image, knownFor, lifeYears, links, name,
             nameFit, path, series
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(Int.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        image = c.section(String.self, forKey: .image) ?? ""
        path = c.section(String.self, forKey: .path) ?? ""
        biography = c.section(String.self, forKey: .biography) ?? ""
        lifeYears = c.section(String.self, forKey: .lifeYears)
        nameFit = c.section(Double.self, forKey: .nameFit)
        facts = c.lossySection([Fact].self, forKey: .facts) ?? []
        links = c.section(Links.self, forKey: .links) ?? Links(imdb: nil, socials: [])
        family = c.section(Family.self, forKey: .family) ?? Family(awards: nil, children: nil, spouse: nil)
        knownFor = c.section(KnownFor.self, forKey: .knownFor) ?? KnownFor(items: [], state: .failed)
        career = c.section(Career.self, forKey: .career) ?? Career(all: nil, chart: nil, state: .failed)
        series = c.section(SeriesList.self, forKey: .series) ?? .failed
        collaborators = c.section(Collaborators.self, forKey: .collaborators)
            ?? Collaborators(people: [], state: .failed)
        awards = c.section(Awards.self, forKey: .awards) ?? Awards(cards: [], more: nil, state: .failed)
    }

    public init(
        awards: Awards,
        biography: String,
        career: Career,
        collaborators: Collaborators,
        facts: [Fact],
        family: Family,
        id: Int,
        image: String,
        knownFor: KnownFor,
        lifeYears: String?,
        links: Links,
        name: String,
        nameFit: Double?,
        path: String,
        series: SeriesList
    ) {
        self.awards = awards
        self.biography = biography
        self.career = career
        self.collaborators = collaborators
        self.facts = facts
        self.family = family
        self.id = id
        self.image = image
        self.knownFor = knownFor
        self.lifeYears = lifeYears
        self.links = links
        self.name = name
        self.nameFit = nameFit
        self.path = path
        self.series = series
    }
}

// MARK: - Header

extension PersonPage {
    /// One fact under the name, with the icon the server names for it.
    public struct Fact: Decodable, Sendable, Equatable {
        public var icon: AppIcon
        public var text: String

        public init(icon: AppIcon, text: String) {
            self.icon = icon
            self.text = text
        }
    }

    public struct Links: Decodable, Sendable, Equatable {
        /// The IMDb page, nil without one.
        public var imdb: String?
        public var socials: [Social]

        private enum CodingKeys: String, CodingKey { case imdb, socials }

        public init(imdb: String?, socials: [Social]) {
            self.imdb = imdb
            self.socials = socials
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            imdb = c.section(String.self, forKey: .imdb)
            // A network this build has no mark for is left out.
            socials = (c.lossySection([Social].self, forKey: .socials) ?? []).filter { $0.kind != .unknown }
        }

        /// Whether the Links row has anything to draw.
        public var isEmpty: Bool { imdb == nil && socials.isEmpty }
    }

    public struct Social: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum, CaseIterable {
            case instagram, tiktok, x, youtube, unknown
        }

        public var kind: Kind
        /// "Bryan Cranston on Instagram": the circle's VoiceOver label.
        public var label: String
        public var url: String
    }

    /// Up to three lines, each left out when it's nil; Wikidata down, all
    /// three are.
    public struct Family: Decodable, Sendable, Equatable {
        /// "7 Emmys, 2 Tonys, 1 Golden Globe": scrolls to Awards.
        public var awards: String?
        public var children: Children?
        public var spouse: Spouse?

        public init(awards: String?, children: Children?, spouse: Spouse?) {
            self.awards = awards
            self.children = children
            self.spouse = spouse
        }

        public var isEmpty: Bool { awards == nil && children == nil && spouse == nil }
    }

    /// Someone in the family; `id` when TMDB knows them, so the name opens
    /// their page.
    public struct FamilyPerson: Decodable, Sendable, Equatable, Hashable {
        public var id: Int?
        public var name: String
    }

    public struct Children: Decodable, Sendable, Equatable {
        /// "Daughter", "Sons", "Children".
        public var label: String
        public var people: [FamilyPerson]
    }

    public struct Spouse: Decodable, Sendable, Equatable {
        public var person: FamilyPerson
        /// What follows the name: " since 1989", ", 1981–1984", or ''.
        public var years: String
    }
}

// MARK: - Known for

extension PersonPage {
    public struct KnownFor: Decodable, Sendable, Equatable {
        public var items: [Item]
        public var state: PartState

        private enum CodingKeys: String, CodingKey { case items, state }

        public init(items: [Item], state: PartState) {
            self.items = items
            self.state = state
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            state = try c.decode(PartState.self, forKey: .state)
            // A kind of work this build can't draw is left out.
            items = (c.lossySection([Item].self, forKey: .items) ?? []).filter { $0.kind != .unknown }
        }

        public struct Item: Decodable, Sendable, Equatable, Identifiable {
            public enum Kind: String, OpenEnum {
                /// Drawn desaturated, and opens nothing.
                case film
                case series
                case unknown
            }

            public var id: Int
            public var kind: Kind
            /// "Breaking Bad, Walter White, 62 episodes": VoiceOver's.
            public var label: String
            /// The part: "Walter White", "Created, directed 5 episodes", "Film".
            public var line1: String
            /// The extent: "62 episodes", or the film's year.
            public var line2: String
            /// '' without one.
            public var poster: String
            public var title: String
        }
    }
}

// MARK: - Career

extension PersonPage {
    public struct Career: Decodable, Sendable, Equatable {
        /// "All 26": the Series count; nil without any.
        public var all: String?
        public var chart: Chart?
        public var state: PartState

        public init(all: String?, chart: Chart?, state: PartState) {
            self.all = all
            self.chart = chart
            self.state = state
        }
    }

    /// A stretch of the track, in % of its width.
    public struct Span: Decodable, Sendable, Equatable, Hashable {
        public var end: Double
        public var start: Double

        public init(start: Double, end: Double) {
            self.start = start
            self.end = end
        }
    }

    /// The career drawn: every position in % of the track, so the app
    /// draws without date maths.
    public struct Chart: Decodable, Sendable, Equatable {
        public var axis: Axis
        /// The decade lines, open wide.
        public var grid: [Double]
        public var guest: Guest?
        /// Whether the key is drawn (a chart of guest ticks only has none).
        public var key: Bool
        public var marker: Marker
        public var rows: [Row]
        public var upcoming: [Upcoming]

        public struct Axis: Decodable, Sendable, Equatable {
            /// Every 20 years: closed and held tall.
            public var phone: [Tick]
            /// Every 10 years: open wide.
            public var wide: [Tick]
        }

        public struct Tick: Decodable, Sendable, Equatable, Hashable {
            public var at: Double
            public var label: String
        }

        /// The white line: Today, or the year the person died.
        public struct Marker: Decodable, Sendable, Equatable {
            public var at: Double
            public var died: Bool
            public var label: String
        }

        /// One-off roles, a tick each, under a rule.
        public struct Guest: Decodable, Sendable, Equatable {
            public var count: Int
            /// "37 guest roles, 1982 to 2022. Show them in Series".
            public var label: String
            public var ticks: [Double]
            /// "1982–2022".
            public var years: String
        }

        public struct Row: Decodable, Sendable, Equatable, Identifiable {
            /// From the first year to the last.
            public var bar: Span
            /// "62 episodes".
            public var episodes: String
            public var id: Int
            /// "Breaking Bad: Walter White, 62 episodes, 2008–2013".
            public var label: String
            public var name: String
            /// The character, else the job.
            public var role: String
            /// The years with a season: the bar breaks between them.
            public var runs: [Span]
            public var voice: Bool
            /// 1 (1–5 episodes), 2 (6–20) or 3 (21 or more).
            public var weight: Int
            /// "2008–2013".
            public var years: String
        }

        /// A series still to come: pink, past Today.
        public struct Upcoming: Decodable, Sendable, Equatable, Identifiable {
            public var bar: Span
            /// "No date yet" or the premiere date.
            public var date: String
            public var id: Int
            public var label: String
            public var name: String
            public var role: String
            /// "In development", or "Premieres Jun 12".
            public var when: String
        }
    }
}

// MARK: - Series

extension PersonPage {
    /// One series in the Series list (and in "As himself").
    public struct ShowRow: Decodable, Sendable, Equatable, Identifiable {
        /// Behind the camera.
        public var behind: Bool
        /// The job: "Executive producer, writer"; '' for none.
        public var crew: String
        /// Only behind the camera: no role item.
        public var crewOnly: Bool
        /// "62 episodes"; nil for crew-only work.
        public var episodes: String?
        /// A guest role.
        public var guest: Bool
        public var id: Int
        public var name: String
        public var role: String
        /// A recurring or main part.
        public var series: Bool
        public var voice: Bool
        /// A series still to come: "In development", "Premieres Jun 12".
        public var when: String?
        public var years: String
    }

    public struct SeriesList: Decodable, Sendable, Equatable {
        /// The pills, "All" first; an empty filter isn't sent.
        public var filters: [Filter]
        /// Rows shown before Show all: six.
        public var preview: Int
        public var rows: [ShowRow]
        /// "As himself": talk and award shows, loaded when opened (`self`).
        public var selfLine: SelfLine?
        public var state: PartState
        /// Still to come, shown open wide above the list.
        public var upcoming: [ShowRow]

        static let failed = SeriesList(filters: [], preview: 6, rows: [], selfLine: nil, state: .failed, upcoming: [])

        private enum CodingKeys: String, CodingKey {
            case filters, preview, rows, state, upcoming
            case selfLine = "self"
        }

        public init(
            filters: [Filter],
            preview: Int,
            rows: [ShowRow],
            selfLine: SelfLine?,
            state: PartState,
            upcoming: [ShowRow]
        ) {
            self.filters = filters
            self.preview = preview
            self.rows = rows
            self.selfLine = selfLine
            self.state = state
            self.upcoming = upcoming
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            state = try c.decode(PartState.self, forKey: .state)
            preview = c.section(Int.self, forKey: .preview) ?? 6
            // A filter this build can't pick is left out.
            filters = (c.lossySection([Filter].self, forKey: .filters) ?? []).filter { $0.id != .unknown }
            rows = c.lossySection([ShowRow].self, forKey: .rows) ?? []
            upcoming = c.lossySection([ShowRow].self, forKey: .upcoming) ?? []
            selfLine = c.section(SelfLine.self, forKey: .selfLine)
        }

        /// The rows a filter shows, in the answer's order.
        public func rows(for filter: Filter.ID) -> [ShowRow] {
            switch filter {
            case .all, .unknown: rows
            case .series: rows.filter(\.series)
            case .guest: rows.filter(\.guest)
            case .crew: rows.filter(\.behind)
            }
        }
    }

    public struct Filter: Decodable, Sendable, Equatable, Identifiable {
        public enum ID: String, OpenEnum, Hashable {
            case all, crew, guest, series, unknown
        }

        /// Where the list folds after `preview` rows (`lib/fold`).
        public enum Fold: String, OpenEnum {
            /// Everywhere.
            case all
            /// Only on a phone (closed): two or three rows hidden.
            case phone
            /// Never: the rows all show.
            case none
            case unknown
        }

        public var count: Int
        public var fold: Fold
        public var id: ID
        /// "All", "Series", "Guest roles", "Behind the camera".
        public var label: String
        /// "Show all 67 series".
        public var showAll: String
    }

    public struct SelfLine: Decodable, Sendable, Equatable {
        public var count: Int
        /// "As himself".
        public var label: String
        /// "46 talk shows, award shows and documentaries".
        public var summary: String
    }
}

// MARK: - Collaborators and Awards

extension PersonPage {
    public struct Collaborators: Decodable, Sendable, Equatable {
        public var people: [Collaborator]
        public var state: PartState

        public init(people: [Collaborator], state: PartState) {
            self.people = people
            self.state = state
        }
    }

    public struct Collaborator: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        /// '' without one.
        public var image: String
        /// "Vince Gilligan, Creator, 3 series, 65 episodes".
        public var label: String
        public var name: String
        /// Their character, else the job.
        public var role: String
    }

    public struct Awards: Decodable, Sendable, Equatable {
        /// At most four: "7 Primetime Emmys".
        public var cards: [Card]
        /// "All 87": opens the awards sheet; nil with one award.
        public var more: String?
        public var state: PartState

        public init(cards: [Card], more: String?, state: PartState) {
            self.cards = cards
            self.more = more
            self.state = state
        }
    }

    public struct Card: Decodable, Sendable, Equatable, Hashable {
        public var count: Int
        /// "Breaking Bad, The Studio, All the Way".
        public var detail: String
        /// "Primetime Emmys".
        public var label: String
    }
}

extension PersonPage {
    /// The website's page for person `id`: the answer's own path once it's
    /// in hand, else `/person/id` (the web's `personPath` without a slug),
    /// which the website sends on to the named page.
    public static func webPath(_ id: Int, page: PersonPage?) -> String {
        guard let path = page?.path, !path.isEmpty else { return "/person/\(id)" }
        return path
    }
}

extension Screen where Value == PersonPage {
    /// The person page for everyone.
    public static func person(_ id: Int) -> Screen {
        Screen(key: "person-\(id)", path: "/api/app/person/\(id)", access: .public)
    }
}
