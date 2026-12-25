import Foundation

/// `GET /api/app/series/:id/seasons/:season`: the season header and the
/// Focus wall by the web's rules: what the viewer hasn't seen first, then the
/// watched group. Signed out there's no Focus and no watched group.
public struct Season: Decodable, Sendable, Equatable {
    public struct Facts: Decodable, Sendable, Equatable {
        /// "All 10 out Dec 18", or the viewer's wait.
        public var binge: String?
        /// "10 episodes", "4 of 10 watched"; '' for a placeholder season.
        public var count: String
        /// "Jun 26, 2024", "Announced", "No date yet".
        public var date: String
        public var last: Last?
        /// "1 skipped".
        public var skipped: String?
    }

    public struct Last: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            /// A time: the season's length or what is left.
            case clock
            /// Complete.
            case eye
            /// The next day or year: the one pink phrase.
            case pink
            case unknown
        }

        public var kind: Kind
        public var text: String
    }

    /// Next up; its overview is the tile's.
    public struct Focus: Decodable, Sendable, Equatable {
        public var episode: EpisodeTile
        /// "6 left in Season 3 · 3h 46m".
        public var left: String
    }

    public struct Fold: Decodable, Sendable, Equatable {
        /// "Show all 24 episodes".
        public var label: String
        /// Open tiles before the fold on a narrow screen.
        public var narrow: Int
        /// Open tiles before the fold wide; nil: wide shows them all.
        public var wide: Int?
    }

    public struct LineEpisode: Decodable, Sendable, Equatable {
        public var episodeNumber: Int
        public var mark: EpisodeMark
        /// Its width weight: the runtime, the season's mean, or 1 each.
        public var weight: Double
    }

    /// A folded run of three or more watched episodes.
    public struct Stack: Decodable, Sendable, Equatable {
        public var episodes: [EpisodeTile]
        /// "4 episodes · Jul 2025".
        public var line: String
        /// "E01–E04 · watched".
        public var title: String
    }

    /// A row of the watched group. A kind this build doesn't know is skipped.
    public enum WatchedItem: Decodable, Sendable, Equatable {
        case episode(EpisodeTile)
        case stack(Stack)

        private enum CodingKeys: String, CodingKey {
            case kind, episode, stack
        }

        private struct UnknownKind: Error {}

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            switch try container.decode(String.self, forKey: .kind) {
            case "episode": self = .episode(try container.decode(EpisodeTile.self, forKey: .episode))
            case "stack": self = .stack(try container.decode(Stack.self, forKey: .stack))
            default: throw UnknownKind()
            }
        }
    }

    public struct Watched: Decodable, Sendable, Equatable {
        /// "6 watched · 1 skipped".
        public var heading: String
        public var items: [WatchedItem]

        private enum CodingKeys: String, CodingKey {
            case heading, items
        }

        public init(heading: String, items: [WatchedItem]) {
            self.heading = heading
            self.items = items
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            heading = try container.decode(String.self, forKey: .heading)
            items = try container.decode(Lossy<WatchedItem>.self, forKey: .items).elements
        }
    }

    public var facts: Facts
    public var focus: Focus?
    public var fold: Fold?
    /// Every episode in order, for the season line.
    public var line: [LineEpisode]
    /// "Season 3", "Specials".
    public var name: String
    public var number: Int
    /// The open and upcoming episodes after Focus, in order.
    public var open: [EpisodeTile]
    public var watched: Watched?

    /// How many open tiles show before "Show all N episodes"; all of them
    /// without a fold. The server counts for a phone's one column and a
    /// desktop's three: `columns` to a row, Focus and the tiles fill at least
    /// two whole rows, and fold only to hide more than one (owner, 25 Dec).
    public func foldedOpen(wide: Bool, columns: Int) -> Int {
        guard let limit = wide ? fold?.wide : fold?.narrow else { return open.count }
        guard columns > 1 else { return min(limit, open.count) }
        let lead = focus == nil ? 0 : 1
        let rows = max(2, (lead + limit + columns - 1) / columns)
        let shown = rows * columns - lead
        return open.count - shown > columns ? shown : open.count
    }

    /// Every episode tile in the season (focus, open, and watched singles/stacks).
    public var allEpisodes: [EpisodeTile] {
        var result: [EpisodeTile] = []
        if let focus {
            result.append(focus.episode)
        }
        result.append(contentsOf: open)
        if let watched {
            for item in watched.items {
                switch item {
                case let .episode(tile):
                    result.append(tile)
                case let .stack(stack):
                    result.append(contentsOf: stack.episodes)
                }
            }
        }
        return result
    }

    /// An episode's mark, from the line: `episode(numbered:)` gathers every
    /// tile first, too much for a lane's body or a mark of a whole season.
    func mark(ofEpisode number: Int) -> EpisodeMark? {
        line.first { $0.episodeNumber == number }?.mark
    }

    /// Looks up one episode tile within this season by episode number.
    public func episode(numbered episodeNumber: Int) -> EpisodeTile? {
        allEpisodes.first { $0.episodeNumber == episodeNumber }
    }

    /// Builds an immediate frame-0 `Episode` from the season's cached tile so
    /// `EpisodeSheet` shows real still, title, air date, runtime, mark, record,
    /// and intra-season (or explicitly bridged cross-season) neighbours.
    public func seededEpisode(
        for target: Episode.Ref,
        previousOverride: Episode.Ref? = nil,
        nextOverride: Episode.Ref? = nil
    ) -> Episode? {
        guard target.seasonNumber == number,
              let tile = episode(numbered: target.episodeNumber) else {
            return nil
        }
        let numbers = line.map(\.episodeNumber)
        let idx = numbers.firstIndex(of: target.episodeNumber)
        let prevRef = idx.flatMap { $0 > 0 ? Episode.Ref(seasonNumber: number, episodeNumber: numbers[$0 - 1]) : nil } ?? previousOverride
        let nextRef = idx.flatMap { $0 + 1 < numbers.count ? Episode.Ref(seasonNumber: number, episodeNumber: numbers[$0 + 1]) : nil } ?? nextOverride
        let total = max(numbers.count, target.episodeNumber)
        return Episode(
            airDate: tile.airDate,
            airDateText: tile.airDateText,
            code: tile.code,
            credits: [],
            episodeNumber: tile.episodeNumber,
            mark: tile.mark,
            next: nextRef,
            position: "Episode \(tile.episodeNumber) of \(total)",
            previous: prevRef,
            // The season knows no rating: the web's unrated words until the
            // episode's own read brings one.
            rating: Episode.Rating(rated: false, text: "No rating"),
            record: tile.record,
            runtime: tile.runtime,
            season: name,
            seasonNumber: tile.seasonNumber,
            still: tile.still,
            sub: tile.mark == .next ? "Next up" : nil,
            title: tile.title
        )
    }

    /// Earlier aired, open (unwatched & unskipped) episodes in this season before `episodeNumber`.
    public func openEpisodes(before episodeNumber: Int) -> [Episode.Ref] {
        line
            .filter { $0.episodeNumber < episodeNumber && $0.mark.isOpen }
            .map { Episode.Ref(seasonNumber: number, episodeNumber: $0.episodeNumber) }
    }

    /// Draws a write on the line and the tiles' records, then places every
    /// tile and Next up again from the line. A season the write leaves alone
    /// stays as the server drew it.
    mutating func draw(_ marking: SeriesMutations.Marking, ownsNextUp: Bool) {
        var records: [Int: WatchRecord?] = [:]
        for i in line.indices {
            let ref = Episode.Ref(seasonNumber: number, episodeNumber: line[i].episodeNumber)
            guard let change = marking(ref, line[i].mark) else { continue }
            line[i].mark = change.mark
            records.updateValue(change.record, forKey: ref.episodeNumber)
        }
        guard !records.isEmpty else { return }
        func record(_ tile: inout EpisodeTile) {
            if let record = records[tile.episodeNumber] { tile.record = record }
        }
        if var focus {
            record(&focus.episode)
            self.focus = focus
        }
        for i in open.indices { record(&open[i]) }
        for i in (watched?.items ?? []).indices {
            switch watched?.items[i] {
            case var .episode(tile)?:
                record(&tile)
                watched?.items[i] = .episode(tile)
            case var .stack(stack)?:
                for j in stack.episodes.indices { record(&stack.episodes[j]) }
                watched?.items[i] = .stack(stack)
            case nil:
                break
            }
        }
        rebalanceAfterLocalMark(ownsNextUp: ownsNextUp)
    }

    /// Re-partitions `focus` (UP NEXT big tile), `open`, `watched`, `facts`, and
    /// the `.next` cyan segment in `line` immediately after a local mark so the
    /// season wall never lags waiting for a server round-trip.
    mutating func rebalanceAfterLocalMark(ownsNextUp: Bool = true) {
        var tilesByNumber: [Int: EpisodeTile] = [:]
        for tile in allEpisodes {
            tilesByNumber[tile.episodeNumber] = tile
        }
        guard !tilesByNumber.isEmpty else { return }

        let canPromoteNextUp = number > 0 && ownsNextUp
        // Clear any stale `.next` mark back to `.open`; promote only when this regular season owns UP NEXT.
        var nextIndex: Int?
        for i in line.indices {
            if line[i].mark == .next {
                line[i].mark = .open
            }
            if canPromoteNextUp && nextIndex == nil && line[i].mark == .open {
                nextIndex = i
            }
        }
        if let nextIndex {
            line[nextIndex].mark = .next
        }

        // An unknown runtime counts as the season's usual one (the web's
        // `fallbackRuntime`).
        let runtimes = tilesByNumber.values.map(\.runtimeMinutes).filter { $0 > 0 }
        let usualRuntime = runtimes.isEmpty
            ? 0
            : Int((Double(runtimes.reduce(0, +)) / Double(runtimes.count)).rounded())
        let allMinutes = runtimes.reduce(0, +) + (tilesByNumber.count - runtimes.count) * usualRuntime

        let nextNumber = nextIndex.map { line[$0].episodeNumber }
        var nextFocus: Focus?
        var nextOpen: [EpisodeTile] = []
        var doneTiles: [EpisodeTile] = []
        var openAiredCount = 0
        var openMinutes = 0
        var watchedCount = 0
        var skippedCount = 0

        for seg in line {
            if seg.mark.isWatched { watchedCount += 1 }
            if seg.mark == .skipped { skippedCount += 1 }
            if seg.mark == .open || seg.mark == .next { openAiredCount += 1 }

            guard var tile = tilesByNumber[seg.episodeNumber] else { continue }
            tile.mark = seg.mark
            if seg.mark == .open || seg.mark == .next {
                openMinutes += tile.runtimeMinutes > 0 ? tile.runtimeMinutes : usualRuntime
            }
            if seg.episodeNumber == nextNumber {
                nextFocus = Focus(episode: tile, left: "")
            } else if seg.mark.isWatched || seg.mark == .skipped {
                doneTiles.append(tile)
            } else {
                nextOpen.append(tile)
            }
        }

        if var f = nextFocus {
            // A `.next` segment is open, so the count is at least 1.
            let countPart = "\(openAiredCount) left in \(name)"
            f.left = openMinutes > 0 ? "\(countPart) · \(DurationFormat.minutes(openMinutes))" : countPart
            focus = f
        } else {
            focus = nil
        }
        open = nextOpen

        if doneTiles.isEmpty {
            watched = nil
        } else {
            var items: [WatchedItem] = []
            var run: [EpisodeTile] = []
            func flushRun() {
                if run.count >= 3, let first = run.first, let last = run.last {
                    items.append(.stack(Stack(
                        episodes: run,
                        line: Self.stackLine(run),
                        title: "\(first.shortCode)–\(last.shortCode) · watched"
                    )))
                } else {
                    for ep in run {
                        items.append(.episode(ep))
                    }
                }
                run.removeAll(keepingCapacity: true)
            }
            for tile in doneTiles {
                if tile.mark == .skipped {
                    flushRun()
                    items.append(.episode(tile))
                } else {
                    // An open episode in between ends the run.
                    if let last = run.last, tile.episodeNumber != last.episodeNumber + 1 { flushRun() }
                    run.append(tile)
                }
            }
            flushRun()

            let skippedWords = skippedCount > 0 ? " · \(skippedCount) skipped" : ""
            watched = Watched(heading: "\(watchedCount) watched\(skippedWords)", items: items)
        }

        redrawFacts(
            watched: watchedCount,
            skipped: skippedCount,
            open: openAiredCount,
            minutes: watchedCount > 0 ? openMinutes : allMinutes
        )
    }

    /// The header's count and time after a mark, as the web's `seasonFacts`
    /// words them. `minutes`: what is left, or the whole season's while
    /// nothing is watched.
    private mutating func redrawFacts(watched: Int, skipped: Int, open: Int, minutes: Int) {
        facts.skipped = skipped > 0 ? "\(skipped) skipped" : nil
        let aired = watched + skipped + open
        // Nothing out yet: no mark changes its count or its first day.
        guard aired > 0 else { return }
        // Still airing: the last fact is the next day out, whatever is marked.
        guard aired == line.count else {
            facts.count = "\(watched) of \(aired) watched"
            return
        }
        facts.count = watched > 0 && open > 0
            ? "\(watched) of \(aired) watched"
            : "\(aired) \(aired == 1 ? "episode" : "episodes")"
        if watched > 0, open == 0 {
            facts.last = Last(kind: .eye, text: "Watched")
        } else if minutes > 0 {
            facts.last = Last(kind: .clock, text: DurationFormat.minutes(minutes) + (watched > 0 ? " left" : ""))
        } else {
            facts.last = nil
        }
    }

    /// A stack's line, as the web's `stackLine`: "4 episodes · Jul 2025", or
    /// its first and last month.
    private static func stackLine(_ run: [EpisodeTile]) -> String {
        let count = "\(run.count) episodes"
        let dates = run.compactMap { $0.record?.at }
        guard let first = dates.min().map(monthYear), let last = dates.max().map(monthYear) else { return count }
        return "\(count) · \(first == last ? first : "\(first) – \(last)")"
    }

    private static func monthYear(_ ms: Double) -> String {
        RelativeDate.monthYear(Date(timeIntervalSince1970: ms / 1000))
    }
}

extension Screen where Value == Season {
    /// The season for everyone: no marks, no Focus, no watched group.
    public static func season(_ number: Int, of series: Int) -> Screen {
        Screen(key: "series-\(series)-season-\(number)", path: "/api/app/series/\(series)/seasons/\(number)", access: .public)
    }

    /// The season with the member's marks: their facts, Focus and watched group.
    public static func memberSeason(_ number: Int, of series: Int) -> Screen {
        Screen(key: "series-\(series)-season-\(number)-me", path: "/api/app/series/\(series)/seasons/\(number)/me")
    }
}
