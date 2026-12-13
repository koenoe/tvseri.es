/// `GET /api/app/series/:id`: the series page as it is for everyone. A part
/// whose read failed comes back empty (nil or []) rather than failing the
/// page. Unknown keys are ignored; the linked words (genres, keywords,
/// Information's parts) decode lossily.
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

        public init(rating: Rating?, url: String?) {
            self.rating = rating
            self.url = url
        }
    }

    /// One Information fact: its label, its words, and the same words in
    /// the parts the web links (the country, each spoken language, the
    /// network), joined by ", ". A fact with nothing linked is one plain
    /// part, its whole value.
    public struct Fact: Decodable, Sendable, Equatable {
        public var label: String
        public var value: String
        public var parts: [LandingLink]

        public init(label: String, value: String, parts: [LandingLink]? = nil) {
            self.label = label
            self.value = value
            self.parts = Self.parts(parts ?? [], value: value)
        }

        private enum CodingKeys: String, CodingKey {
            case label, parts, value
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            self.init(
                label: try c.decode(String.self, forKey: .label),
                value: try c.decode(String.self, forKey: .value),
                parts: c.landingLinks(forKey: .parts)
            )
        }

        /// An answer from before the parts (or one whose parts didn't
        /// decode) reads as its whole value, plain.
        private static func parts(_ parts: [LandingLink], value: String) -> [LandingLink] {
            parts.isEmpty ? [LandingLink(text: value)] : parts
        }
    }

    public struct NextSeason: Decodable, Sendable, Equatable {
        public enum Confidence: String, OpenEnum {
            case low, medium, high
            case unknown
        }

        public var confidence: Confidence?
        public var reason: String

        public init(confidence: Confidence?, reason: String) {
            self.confidence = confidence
            self.reason = reason
        }
    }

    /// The network, as Information draws it (the web's `Network`): its
    /// wordmark in a 96 × 32 box, or its name without one.
    public struct Network: Decodable, Sendable, Equatable {
        public var id: Int
        /// TMDB's wide wordmark, '' without one.
        public var logo: String
        public var name: String
        /// True: draw the wordmark white. False: it can't be whitened (a
        /// filled block), so it keeps its colours on a light chip.
        public var silhouette: Bool

        private enum CodingKeys: String, CodingKey {
            case id, logo, name, silhouette
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = try container.decode(Int.self, forKey: .id)
            logo = try container.decodeIfPresent(String.self, forKey: .logo) ?? ""
            name = try container.decode(String.self, forKey: .name)
            silhouette = try container.decodeIfPresent(Bool.self, forKey: .silhouette) ?? true
        }
    }

    public struct Recommendation: Decodable, Sendable, Equatable, Identifiable {
        public var color: String
        public var id: Int
        public var poster: String
        public var title: String

        private enum CodingKeys: String, CodingKey {
            case color, id, poster, title
        }

        public init(color: String = "", id: Int, poster: String, title: String) {
            self.color = color
            self.id = id
            self.poster = poster
            self.title = title
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            color = try c.decodeIfPresent(String.self, forKey: .color) ?? ""
            id = try c.decode(Int.self, forKey: .id)
            poster = try c.decode(String.self, forKey: .poster)
            title = try c.decode(String.self, forKey: .title)
        }
    }

    public struct ContentRating: Decodable, Sendable, Equatable {
        /// Spoken: "Rated 15".
        public var label: String
        /// "15", "TV-MA": drawn in its outlined box.
        public var value: String

        public init(label: String, value: String) {
            self.label = label
            self.value = value
        }
    }

    public struct Provider: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case yours, stream, rent, buy
            case unknown
        }

        public var kind: Kind
        /// The tile's spoken name: "Disney+", "On your Paramount+".
        public var label: String
        /// TMDB's square logo.
        public var logo: String
        public var name: String

        public var isDimmed: Bool {
            kind == .rent || kind == .buy
        }

        private enum CodingKeys: String, CodingKey {
            case kind, label, logo, name
        }

        public init(kind: Kind = .stream, label: String, logo: String, name: String) {
            self.kind = kind
            self.label = label
            self.logo = logo
            self.name = name
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            kind = try container.decodeIfPresent(Kind.self, forKey: .kind) ?? .stream
            label = try container.decode(String.self, forKey: .label)
            logo = try container.decode(String.self, forKey: .logo)
            name = try container.decode(String.self, forKey: .name)
        }
    }

    public struct Progress: Decodable, Sendable, Equatable {
        /// The aired share, 0–100 (100 unless a season airs).
        public var aired: Double
        /// A season airs: a tick at `aired`, the rest not aired.
        public var airing: Bool
        /// "47 episodes", "26h 51m in all": plain words joined by " · ".
        public var facts: [String]
        /// "Watch history: 47 episodes · 26h 51m in all".
        public var label: String
    }

    public struct Prompt: Decodable, Sendable, Equatable {
        public var finished: String
        /// The card's spoken group name.
        public var label: String
        public var notNow: String
        /// "Seen The Bear before?"
        public var question: String
        public var starting: String
        public var upTo: String
    }

    /// A fact of a meta line (`AppFactSchema`): the hero's, a Home tile's,
    /// This week's. The server names its icon; its kind says what it is
    /// (the hero shortens genres by whole names).
    public struct MetaFact: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case date, seasons, genres, keyword, network, recommendation
            case unknown
        }

        public var icon: AppIcon
        public var kind: Kind
        public var text: String

        public init(icon: AppIcon, kind: Kind, text: String) {
            self.icon = icon
            self.kind = kind
            self.text = text
        }
    }

    /// A season in the season menu.
    public struct SeasonOption: Decodable, Sendable, Equatable, Identifiable {
        /// "Season 3", "Specials".
        public var name: String
        public var number: Int
        /// "2024 · 10 episodes", "Announced", "No date yet".
        public var sub: String
        /// The row's state, viewer-free signed out: the airing next episode
        /// and weekday ("E04 Fri") or the announced year ("2027"), else ''.
        /// Absent from answers cached before the field shipped.
        public var state: String?
        /// The state's tone: default, done or pink.
        public var tone: String?
        /// The row's spoken label ("Season 5, airing, next episode 4 on Fri").
        public var label: String?

        public var id: Int { number }

        /// The season menu row's subtitle (Overlays · Menus): the state
        /// first, as the web reads it, then the count without the year,
        /// which the season header already shows ("E04 Fri · 9 episodes",
        /// "10 episodes", "Announced", "No date yet"). A menu draws no
        /// colour, so a pink state is plain words here.
        public var menuSubtitle: String {
            let count = sub.split(separator: " · ").last.map(String.init) ?? sub
            guard let state, !state.isEmpty else { return count }
            return "\(state) · \(count)"
        }

        /// The episode count the subtitle names ("2024 · 10 episodes" → 10),
        /// for a loading grid of the season's size; nil when it names none
        /// ("Announced").
        public var episodeCount: Int? {
            for part in sub.split(separator: " · ").reversed() {
                let words = part.split(separator: " ")
                if words.count == 2, words[1] == "episodes" || words[1] == "episode", let count = Int(words[0]) {
                    return count
                }
            }
            return nil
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
    /// The meta line's genres one by one, each opening its genre's landing;
    /// [] in answers from before the links (the meta line's words stand).
    public var genres: [LandingLink]
    /// The same line with each fact's kind and icon.
    public var meta: [MetaFact]
    public var id: Int
    public var imdb: IMDb?
    /// The Information block, in the web's order.
    public var information: [Fact]
    /// Storyline's chips: a theme's keyword (or a genre TMDB only has as a
    /// keyword) opens its landing; the rest are plain chips.
    public var keywords: [LandingLink]
    /// The age rating in the request's region ("15", "TV-MA"); nil without
    /// one, and in answers cached before it shipped.
    public var contentRating: ContentRating?
    /// The service it streams on in that region; nil where none does.
    public var provider: Provider?
    /// The hero's progress line signed out: the empty bar and the series'
    /// size; nil in answers cached before it shipped.
    public var progress: Progress?
    /// "Seen The Bear before?" and its answers; nil before the premiere.
    public var prompt: Prompt?
    /// nil without a network, and in answers cached before the field shipped.
    public var network: Network?
    /// Confidence meter and reason under the "Next season" Information item;
    /// nil when dated or absent from older answers.
    public var nextSeason: NextSeason?
    public var recommendations: [Recommendation]
    /// The cast's read failed: "The cast didn't load." with Try again, not
    /// a missing section. False in answers from before the field.
    public var castFailed: Bool
    /// The recommendations' read failed: their section says so.
    public var recommendationsFailed: Bool
    /// Part of the answer failed (an outage): it never replaces a good kept
    /// copy's sections (`merging(kept:)`).
    public var degraded: Bool
    /// Specials last.
    public var seasons: [SeasonOption]
    public var slug: String
    public var title: String
    public struct WaitOffer: Decodable, Sendable, Equatable {
        /// "All 10 out Fri Dec 18" or "All out: no date yet · back when the last one airs"
        public var offer: String
        public var season: Int

        public init(offer: String, season: Int) {
            self.offer = offer
            self.season = season
        }
    }

    /// The airing weekly season a signed-out visitor can sign in to wait out; nil otherwise.
    public var wait: WaitOffer?
    /// Official site URL for Information's Links row; nil when absent.
    public var website: String?

    /// The website's page for this series, as the web's `showPath`.
    public var webPath: String {
        slug.isEmpty ? "/\(id)" : "/\(id)/\(slug)"
    }

    /// The website's page for series `id`: the answer's own path once it's
    /// in hand, else `/id`, which the website sends on to the named page.
    public static func webPath(_ id: Int, series: Series?) -> String {
        series?.webPath ?? "/\(id)"
    }

    /// The season the wall opens on signed out: the first numbered one
    /// (specials come last), as the web.
    public var firstSeason: Int? {
        seasons.first { $0.number > 0 }?.number ?? seasons.first?.number
    }
}

extension Series {
    private enum CodingKeys: String, CodingKey {
        case art, cast, castFailed, contentRating, creators, degraded, description, facts, genres, id, imdb,
             information, keywords, meta, network, nextSeason, progress, prompt, provider, recommendations,
             recommendationsFailed, seasons, slug, title, wait, website
    }

    /// The synthesized decoding, except the linked words: lossy, and empty
    /// where an answer from before them has none.
    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        art = try c.decode(Art.self, forKey: .art)
        cast = try c.decodeIfPresent(Cast.self, forKey: .cast)
        contentRating = try c.decodeIfPresent(ContentRating.self, forKey: .contentRating)
        creators = try c.decode([Creator].self, forKey: .creators)
        description = try c.decode(String.self, forKey: .description)
        facts = try c.decode([String].self, forKey: .facts)
        genres = c.landingLinks(forKey: .genres)
        id = try c.decode(Int.self, forKey: .id)
        imdb = try c.decodeIfPresent(IMDb.self, forKey: .imdb)
        information = try c.decode([Fact].self, forKey: .information)
        keywords = c.landingLinks(forKey: .keywords)
        meta = try c.decode([MetaFact].self, forKey: .meta)
        network = try c.decodeIfPresent(Network.self, forKey: .network)
        nextSeason = try c.decodeIfPresent(NextSeason.self, forKey: .nextSeason)
        progress = try c.decodeIfPresent(Progress.self, forKey: .progress)
        prompt = try c.decodeIfPresent(Prompt.self, forKey: .prompt)
        provider = try c.decodeIfPresent(Provider.self, forKey: .provider)
        recommendations = try c.decode([Recommendation].self, forKey: .recommendations)
        castFailed = try c.decodeIfPresent(Bool.self, forKey: .castFailed) ?? false
        recommendationsFailed = try c.decodeIfPresent(Bool.self, forKey: .recommendationsFailed) ?? false
        degraded = try c.decodeIfPresent(Bool.self, forKey: .degraded) ?? false
        seasons = try c.decode([SeasonOption].self, forKey: .seasons)
        slug = try c.decode(String.self, forKey: .slug)
        title = try c.decode(String.self, forKey: .title)
        wait = try c.decodeIfPresent(WaitOffer.self, forKey: .wait)
        website = try c.decodeIfPresent(String.self, forKey: .website)
    }
}

extension Series: PartialAnswer {}

extension Series {
    /// This answer as the page shows it over `kept` (the copy drawn
    /// before): a degraded answer's failed sections take the kept copy's,
    /// when it has them.
    public func merging(kept: Series?) -> Series {
        guard degraded, let kept, kept.id == id else { return self }
        var shown = self
        if castFailed, !kept.castFailed, kept.cast != nil {
            shown.cast = kept.cast
            shown.castFailed = false
        }
        if recommendationsFailed, !kept.recommendationsFailed, !kept.recommendations.isEmpty {
            shown.recommendations = kept.recommendations
            shown.recommendationsFailed = false
        }
        return shown
    }
}

extension Screen where Value == Series {
    /// The series for everyone, its content rating and streaming service in
    /// `region` (the device's, ISO 3166 alpha-2; the server falls back to US).
    public static func series(_ id: Int, region: String) -> Screen {
        Screen(key: "series-\(id)-\(region)", path: "/api/app/series/\(id)", access: .public, query: ["region": region])
    }
}

extension Series {
    /// Whether the series has aired, for the controls that mark it: the
    /// member's state, else the series' answer (its prompt comes with the
    /// premiere), else the opening tile's word. `series` is nil while the
    /// page loads, so a key never turns off before anything has answered.
    public static func hasAired(_ series: Series?, me: SeriesMe?, hint: Bool) -> Bool {
        if let me { return me.airedCount > 0 }
        if let series { return series.prompt != nil }
        return hint
    }
}
