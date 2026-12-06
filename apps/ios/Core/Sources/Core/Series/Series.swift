/// `GET /api/app/series/:id`: the series page as it is for everyone. A part
/// whose read failed comes back empty (nil or []) rather than failing the
/// page. Unknown keys are ignored.
public struct Series: Decodable, Sendable, Equatable, Identifiable {
    public struct Art: Decodable, Sendable, Equatable {
        /// TMDB URLs, '' for what the series lacks.
        public var backdrop: String
        /// `#rrggbb`: the page ink.
        public var backdropColor: String
        public var logo: String
        public var poster: String
    }

    public struct Cast: Decodable, Sendable, Equatable {
        /// The faces before "+N".
        public var faces: [Person]
        /// Spoken: "All cast and crew, 57 people".
        public var label: String
        /// "+52"; nil when the faces are everyone.
        public var more: String?
    }

    public struct Creator: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        public var name: String
    }

    public struct IMDb: Decodable, Sendable, Equatable {
        public struct Rating: Decodable, Sendable, Equatable {
            /// "8.6".
            public var value: String
            /// "350K", '' without votes.
            public var votes: String

            public init(value: String, votes: String) {
                self.value = value
                self.votes = votes
            }
        }

        public var rating: Rating?
        public var url: String?
    }

    public struct Fact: Decodable, Sendable, Equatable {
        public var label: String
        public var value: String

        public init(label: String, value: String) {
            self.label = label
            self.value = value
        }
    }

    public struct Recommendation: Decodable, Sendable, Equatable, Identifiable {
        public var id: Int
        public var poster: String
        public var title: String
    }

    /// A season in the season menu.
    public struct SeasonOption: Decodable, Sendable, Equatable, Identifiable {
        /// "Season 3", "Specials".
        public var name: String
        public var number: Int
        /// "2024 · 10 episodes", "Announced", "No date yet".
        public var sub: String

        public var id: Int { number }

        /// The season menu row's subtitle (Overlays · Menus): the count
        /// without the year, which the season header already shows ("10
        /// episodes", "Announced", "No date yet"). The board puts the
        /// viewer's state first ("Watched · 9 episodes"); the series answer
        /// has no per-season state yet.
        public var menuSubtitle: String {
            sub.components(separatedBy: " · ").last ?? sub
        }

        public init(name: String, number: Int, sub: String) {
            self.name = name
            self.number = number
            self.sub = sub
        }
    }

    public var art: Art
    public var cast: Cast?
    public var creators: [Creator]
    public var description: String
    /// The hero's meta line: "2022", "5 seasons", "Comedy, Drama".
    public var facts: [String]
    public var id: Int
    public var imdb: IMDb?
    /// The Information block, in the web's order.
    public var information: [Fact]
    public var keywords: [String]
    public var recommendations: [Recommendation]
    /// Specials last.
    public var seasons: [SeasonOption]
    public var slug: String
    public var title: String

    /// The website's page for this series, as the web's `showPath`.
    public var webPath: String {
        slug.isEmpty ? "/\(id)" : "/\(id)/\(slug)"
    }

    /// The season the wall opens on signed out: the first numbered one
    /// (specials come last), as the web.
    public var firstSeason: Int? {
        seasons.first { $0.number > 0 }?.number ?? seasons.first?.number
    }
}

extension Screen where Value == Series {
    public static func series(_ id: Int) -> Screen {
        Screen(key: "series-\(id)", path: "/api/app/series/\(id)", access: .public)
    }
}
