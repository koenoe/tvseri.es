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

        public init(kind: Kind, text: String) {
            self.kind = kind
            self.text = text
        }
    }

    public struct Focus: Decodable, Sendable, Equatable {
        /// The overview, two lines on the tile.
        public var description: String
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

        public init(label: String, narrow: Int, wide: Int?) {
            self.label = label
            self.narrow = narrow
            self.wide = wide
        }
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
    /// once unfolded, or without a fold.
    public func visibleOpen(wide: Bool, unfolded: Bool) -> Int {
        guard let fold, !unfolded else { return open.count }
        let limit = wide ? fold.wide ?? open.count : fold.narrow
        return min(limit, open.count)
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
            description: tile.description,
            episodeNumber: tile.episodeNumber,
            mark: tile.mark,
            next: nextRef,
            position: "Episode \(tile.episodeNumber) of \(total)",
            previous: prevRef,
            rating: Episode.Rating(rated: false, text: ""),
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

    /// Optimistically updates marks and watch records across `focus`, `open`,
    /// `watched`, and `line`, then immediately rebalances UP NEXT `focus`,
    /// `.next` cyan segment in `line`, `open`, and `watched` on frame 0.
    public mutating func setMark(
        _ nextMark: EpisodeMark,
        for refs: Set<Episode.Ref>,
        record nextRecord: WatchRecord? = nil,
        updateRecord: Bool = false,
        ownsNextUp: Bool = true
    ) {
        guard !refs.isEmpty else { return }
        if var f = focus, refs.contains(f.episode.ref) {
            f.episode.mark = nextMark
            if updateRecord { f.episode.record = nextRecord }
            focus = f
        }
        for i in open.indices where refs.contains(open[i].ref) {
            open[i].mark = nextMark
            if updateRecord { open[i].record = nextRecord }
        }
        if var w = watched {
            for i in w.items.indices {
                switch w.items[i] {
                case var .episode(ep) where refs.contains(ep.ref):
                    ep.mark = nextMark
                    if updateRecord { ep.record = nextRecord }
                    w.items[i] = .episode(ep)
                case var .stack(stack):
                    var changed = false
                    for j in stack.episodes.indices where refs.contains(stack.episodes[j].ref) {
                        stack.episodes[j].mark = nextMark
                        if updateRecord { stack.episodes[j].record = nextRecord }
                        changed = true
                    }
                    if changed { w.items[i] = .stack(stack) }
                default:
                    break
                }
            }
            watched = w
        }
        for i in line.indices {
            let ref = Episode.Ref(seasonNumber: number, episodeNumber: line[i].episodeNumber)
            if refs.contains(ref) {
                line[i].mark = nextMark
            }
        }
        rebalanceAfterLocalMark(ownsNextUp: ownsNextUp)
    }

    /// Optimistically marks or unmarks every aired non-skipped episode in this season
    /// across tiles and `line`, then rebalances `focus`, `open`, `watched`, and `.next`.
    public mutating func setMarkForAllAired(
        _ nextMark: EpisodeMark,
        record nextRecord: WatchRecord? = nil,
        updateRecord: Bool = false,
        ownsNextUp: Bool = true
    ) {
        if var f = focus, f.episode.mark.isAired, f.episode.mark != .skipped {
            f.episode.mark = nextMark
            if updateRecord { f.episode.record = nextRecord }
            focus = f
        }
        for i in open.indices where open[i].mark.isAired && open[i].mark != .skipped {
            open[i].mark = nextMark
            if updateRecord { open[i].record = nextRecord }
        }
        if var w = watched {
            for i in w.items.indices {
                switch w.items[i] {
                case var .episode(ep) where ep.mark.isAired && ep.mark != .skipped:
                    ep.mark = nextMark
                    if updateRecord { ep.record = nextRecord }
                    w.items[i] = .episode(ep)
                case var .stack(stack):
                    for j in stack.episodes.indices where stack.episodes[j].mark.isAired && stack.episodes[j].mark != .skipped {
                        stack.episodes[j].mark = nextMark
                        if updateRecord { stack.episodes[j].record = nextRecord }
                    }
                    w.items[i] = .stack(stack)
                default:
                    break
                }
            }
            watched = w
        }
        for i in line.indices where line[i].mark.isAired && line[i].mark != .skipped {
            line[i].mark = nextMark
        }
        rebalanceAfterLocalMark(ownsNextUp: ownsNextUp)
    }

    /// Optimistically toggles skipped state for episode `codes` across tiles and
    /// `line`, then rebalances `focus`, `open`, `watched`, and `.next`.
    public mutating func setSkipped(_ skipped: Bool, codes: Set<String>, ownsNextUp: Bool = true) {
        guard !codes.isEmpty else { return }
        let nextMark: EpisodeMark = skipped ? .skipped : .open
        let nextRecord: WatchRecord? = skipped ? WatchRecord(text: "Skipped") : nil
        if var f = focus, codes.contains(f.episode.code) {
            f.episode.mark = nextMark
            f.episode.record = nextRecord
            focus = f
        }
        for i in open.indices where codes.contains(open[i].code) {
            open[i].mark = nextMark
            open[i].record = nextRecord
        }
        if var w = watched {
            for i in w.items.indices {
                switch w.items[i] {
                case var .episode(ep) where codes.contains(ep.code):
                    ep.mark = nextMark
                    ep.record = nextRecord
                    w.items[i] = .episode(ep)
                case var .stack(stack):
                    var changed = false
                    for j in stack.episodes.indices where codes.contains(stack.episodes[j].code) {
                        stack.episodes[j].mark = nextMark
                        stack.episodes[j].record = nextRecord
                        changed = true
                    }
                    if changed { w.items[i] = .stack(stack) }
                default:
                    break
                }
            }
            watched = w
        }
        for i in line.indices {
            let code = Episode.Ref.formatCode(season: number, episode: line[i].episodeNumber)
            if codes.contains(code) {
                line[i].mark = nextMark
            }
        }
        rebalanceAfterLocalMark(ownsNextUp: ownsNextUp)
    }

    /// Re-partitions `focus` (UP NEXT big tile), `open`, `watched`, `facts`, and
    /// the `.next` cyan segment in `line` immediately after a local mark so the
    /// season wall never lags waiting for a server round-trip.
    public mutating func rebalanceAfterLocalMark(ownsNextUp: Bool = true) {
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

        let nextNumber = nextIndex.map { line[$0].episodeNumber }
        var nextFocus: Focus?
        var nextOpen: [EpisodeTile] = []
        var doneTiles: [EpisodeTile] = []
        var openAiredCount = 0
        var openMinutes = 0
        var hasRuntime = false
        var watchedCount = 0
        var skippedCount = 0

        for seg in line {
            if seg.mark.isWatched { watchedCount += 1 }
            if seg.mark == .skipped { skippedCount += 1 }
            if seg.mark == .open || seg.mark == .next { openAiredCount += 1 }

            guard var tile = tilesByNumber[seg.episodeNumber] else { continue }
            tile.mark = seg.mark
            if seg.mark == .open || seg.mark == .next, let mins = Self.parseRuntimeMinutes(tile.runtime) {
                openMinutes += mins
                hasRuntime = true
            }
            if seg.episodeNumber == nextNumber {
                nextFocus = Focus(description: tile.description, episode: tile, left: "")
            } else if seg.mark.isWatched || seg.mark == .skipped {
                doneTiles.append(tile)
            } else {
                nextOpen.append(tile)
            }
        }

        if var f = nextFocus {
            let countPart = openAiredCount > 1 ? "\(openAiredCount) left in \(name)" : "1 left in \(name)"
            f.left = (hasRuntime && openMinutes > 0) ? "\(countPart) · \(DurationFormat.minutes(openMinutes))" : countPart
            focus = f
        } else {
            focus = nil
        }
        open = nextOpen

        if doneTiles.isEmpty {
            watched = nil
        } else {
            let existingStackDates = Dictionary(
                (watched?.items ?? []).compactMap { item -> (Int, String)? in
                    guard case let .stack(stack) = item,
                          let firstEp = stack.episodes.first?.episodeNumber,
                          let dotRange = stack.line.range(of: " · ") else { return nil }
                    return (firstEp, String(stack.line[dotRange.upperBound...]))
                },
                uniquingKeysWith: { _, latest in latest }
            )
            var items: [WatchedItem] = []
            var run: [EpisodeTile] = []
            func flushRun() {
                if run.count >= 3, let first = run.first, let last = run.last {
                    let dateLabel = existingStackDates[first.episodeNumber]
                        ?? first.record?.at.map { Self.formatMonthYear($0) }
                    let lineText = dateLabel.map { "\(run.count) episodes · \($0)" } ?? "\(run.count) episodes"
                    let stack = Stack(
                        episodes: run,
                        line: lineText,
                        title: "\(first.shortCode)–\(last.shortCode) · watched"
                    )
                    items.append(.stack(stack))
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
                    run.append(tile)
                }
            }
            flushRun()

            let headingParts: [String] = [
                watchedCount > 0 ? "\(watchedCount) watched" : nil,
                skippedCount > 0 ? "\(skippedCount) skipped" : nil,
            ].compactMap { $0 }
            watched = Watched(heading: headingParts.joined(separator: " · "), items: items)
        }

        if !line.isEmpty {
            if watchedCount > 0 || skippedCount > 0 {
                facts.count = "\(watchedCount) of \(line.count) watched"
            } else {
                let word = line.count == 1 ? "episode" : "episodes"
                facts.count = "\(line.count) \(word)"
            }
            facts.skipped = skippedCount > 0 ? "\(skippedCount) skipped" : nil
        }
    }

    private static func formatMonthYear(_ ms: Double) -> String {
        Date(timeIntervalSince1970: ms / 1000).formatted(
            Date.FormatStyle()
                .year()
                .month(.abbreviated)
                .locale(Locale(identifier: "en_US_POSIX"))
        )
    }

    private static func parseRuntimeMinutes(_ runtime: String) -> Int? {
        guard !runtime.isEmpty else { return nil }
        var total = 0
        var matched = false
        for token in runtime.split(separator: " ") {
            if token.hasSuffix("h"), let h = Int(token.dropLast()) {
                total += h * 60
                matched = true
            } else if token.hasSuffix("m"), let m = Int(token.dropLast()) {
                total += m
                matched = true
            }
        }
        return matched ? total : nil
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
