import Foundation

/// Edit mode in the Watch History sheet (`WatchHistorySheet` + `ChipPaintGrid`).
public enum HistoryEditMode: String, CaseIterable, Identifiable, Sendable {
    case mark
    case upTo
    case date

    public var id: Self { self }

    public var label: String {
        switch self {
        case .mark: "Tap marks"
        case .upTo: "Up to here"
        case .date: "Tap sets a date"
        }
    }

    public var compactLabel: String {
        switch self {
        case .mark: "Tap marks"
        case .upTo: "Up to here"
        case .date: "Set a date"
        }
    }

    public var hint: String {
        switch self {
        case .mark: "Tap toggles · drag paints a run: start on unwatched marks, on watched unmarks"
        case .upTo: "Tap picks the last episode you saw · drag marks from the season start"
        case .date: "Tap picks a date · drag across episodes to date a run"
        }
    }
}

/// Date option in "I'm up to…" (`UpToSheet`).
public enum UpToWhen: String, CaseIterable, Identifiable, Sendable {
    case now
    case release
    case unknown

    public var id: Self { self }

    public var label: String {
        switch self {
        case .now: "Just now"
        case .release: "On release dates"
        case .unknown: "I don’t remember"
        }
    }

    public var shortLabel: String {
        switch self {
        case .now: "just now"
        case .release: "on release dates"
        case .unknown: "I don’t remember when"
        }
    }

    public func detail(time: String) -> String {
        switch self {
        case .now: "Dated today, \(time) · counts in Stats"
        case .release: "Each on its air day · counts in the year it aired"
        case .unknown: "Counts as watched, not in Stats by date"
        }
    }

    public var markWhen: MarkWhen {
        switch self {
        case .now: .now
        case .release: .localRelease()
        case .unknown: .unknown
        }
    }
}

/// Direction of a drag-to-paint chip run.
public enum ChipPaintDirection: Sendable, Equatable {
    case mark
    case unmark
}

/// Single-source plan for a drag-to-paint run across a season's chips, used for
/// both live preview pill wording and release-time commit refs.
public struct ChipPaintPlan: Sendable, Equatable {
    public let span: ClosedRange<Int>
    public let direction: ChipPaintDirection
    public let todo: [Episode.Ref]
    public let dateRefs: [Episode.Ref]
    public let rangeText: String
    public let previewText: String
    public let durationMinutes: Int
}

/// Plan for "I'm up to…": episodes to mark up to `target` across regular
/// seasons, and later watched episodes in `target`'s season to unmark.
public struct UpToPlan: Sendable, Equatable {
    public let target: Episode.Ref?
    public let mark: [Episode.Ref]
    public let unmark: [Episode.Ref]

    public var isEmpty: Bool {
        mark.isEmpty && unmark.isEmpty
    }

    public func hintLine(in history: SeriesHistory) -> String {
        guard let target else { return "Pick the last episode you saw." }
        let title = history.seasons
            .first { $0.seasonNumber == target.seasonNumber }?
            .episodes.first { $0.episodeNumber == target.episodeNumber }?.title
        let code = target.code
        let name = if let title, !title.isEmpty { "\(code) \(title)" } else { code }
        let marksText = mark.isEmpty
            ? "nothing new to mark"
            : "marks \(mark.count) (\(Episode.Ref.codeRange(mark)))"
        let unmarksText = unmark.isEmpty
            ? ""
            : " · unmarks \(unmark.count) (\(Episode.Ref.codeRange(unmark)))"
        return "Up to \(name) · \(marksText)\(unmarksText)"
    }

    public func actionState(when: UpToWhen) -> (label: String, disabled: Bool) {
        guard target != nil else { return ("Pick an episode", true) }
        if !mark.isEmpty {
            let word = mark.count == 1 ? "episode" : "episodes"
            return ("Mark \(mark.count) \(word) · \(when.shortLabel)", false)
        }
        if !unmark.isEmpty {
            return ("Unmark \(unmark.count)", false)
        }
        return ("Nothing to change", true)
    }

    public func savedMessage() -> String {
        if !mark.isEmpty && !unmark.isEmpty {
            let word = mark.count == 1 ? "episode" : "episodes"
            return "Marked \(mark.count) \(word) watched · unmarked \(unmark.count)"
        }
        if !mark.isEmpty {
            let word = mark.count == 1 ? "episode" : "episodes"
            return "Marked \(mark.count) \(word) watched"
        }
        let word = unmark.count == 1 ? "episode" : "episodes"
        return "Unmarked \(unmark.count) \(word)"
    }
}

// MARK: - SeriesHistory domain operations

extension SeriesHistory {
    /// Regular (non-specials) seasons in display order.
    public var regularSeasons: [SeasonGroup] {
        seasons.filter { $0.seasonNumber > 0 }
    }

    /// Aired, unwatched, non-skipped episodes in `seasonNumber`, or across all
    /// regular seasons when `seasonNumber == nil`.
    public func openEpisodes(inSeason seasonNumber: Int?) -> [Episode.Ref] {
        let targets: [SeasonGroup] = if let seasonNumber {
            seasons.filter { $0.seasonNumber == seasonNumber }
        } else {
            regularSeasons
        }
        return targets.flatMap { season in
            season.episodes
                .filter { $0.isAired && !$0.isWatched && $0.mark != .skipped }
                .map { Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: $0.episodeNumber) }
        }
    }

    /// Aired, unwatched, non-skipped episodes strictly before `target` within the
    /// same regular season (`S00` specials never prompt for earlier episodes).
    public func openEpisodes(before target: Episode.Ref) -> [Episode.Ref] {
        guard target.seasonNumber > 0,
              let season = seasons.first(where: { $0.seasonNumber == target.seasonNumber }) else {
            return []
        }
        var result: [Episode.Ref] = []
        for episode in season.episodes where episode.isAired && episode.episodeNumber < target.episodeNumber {
            if !episode.isWatched && episode.mark != .skipped {
                result.append(Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: episode.episodeNumber))
            }
        }
        return result
    }

    /// Computes the "I'm up to…" plan for `target`.
    public func upToPlan(target: Episode.Ref?) -> UpToPlan {
        guard let target else { return UpToPlan(target: nil, mark: [], unmark: []) }
        var mark: [Episode.Ref] = []
        var unmark: [Episode.Ref] = []
        for season in regularSeasons {
            for episode in season.episodes where episode.isAired {
                let ref = Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: episode.episodeNumber)
                if ref <= target {
                    if !episode.isWatched && episode.mark != .skipped {
                        mark.append(ref)
                    }
                } else if season.seasonNumber == target.seasonNumber && episode.isWatched {
                    unmark.append(ref)
                }
            }
        }
        return UpToPlan(target: target, mark: mark, unmark: unmark)
    }

    /// All aired, non-skipped episodes in `seasonNumber` (for re-dating a whole season).
    public func airedNonSkippedEpisodes(inSeason seasonNumber: Int) -> [Episode.Ref] {
        seasons
            .filter { $0.seasonNumber == seasonNumber }
            .flatMap { season in
                season.episodes
                    .filter { $0.isAired && $0.mark != .skipped }
                    .map { Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: $0.episodeNumber) }
            }
    }

    /// Captures each ref's prior `MarkWhen` so Undo restores original watch dates instead of `.now`.
    public func restoreItems(for refs: [Episode.Ref]) -> [SeriesMarkCommand.EpisodeMarkItem] {
        var result: [SeriesMarkCommand.EpisodeMarkItem] = []
        let bySeason = Dictionary(seasons.map { ($0.seasonNumber, $0) }, uniquingKeysWith: { _, latest in latest })
        for ref in refs {
            guard let ep = bySeason[ref.seasonNumber]?.episodes.first(where: { $0.episodeNumber == ref.episodeNumber }),
                  let prior = ep.previousWhen else { continue }
            result.append(SeriesMarkCommand.EpisodeMarkItem(ref: ref, when: prior))
        }
        return result
    }

    /// Builds the `SeriesMarkCommand` and compound Undo commands to date a whole
    /// season (all aired non-skipped episodes, matching web `useSeasonSection.ts`)
    /// or all open episodes of the whole series without losing prior dates on Undo.
    public func scopeDateCommand(season: Int?, when: MarkWhen) -> (command: SeriesMarkCommand, undo: [SeriesMarkCommand]) {
        if let season {
            let allRefs = airedNonSkippedEpisodes(inSeason: season)
            let previouslyWatched = restoreItems(for: allRefs)
            let previouslyOpen = openEpisodes(inSeason: season)
            if !allRefs.isEmpty {
                let items = allRefs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
                var undoCmds: [SeriesMarkCommand] = []
                if !previouslyOpen.isEmpty {
                    undoCmds.append(.unmarkEpisodes(previouslyOpen))
                }
                if !previouslyWatched.isEmpty {
                    undoCmds.append(.markEpisodes(previouslyWatched))
                }
                if undoCmds.isEmpty {
                    undoCmds = [.unmarkScope(seasonNumber: season)]
                }
                return (.markEpisodes(items), undoCmds)
            }
        }
        let openRefs = openEpisodes(inSeason: season)
        if case .release = when, !openRefs.isEmpty {
            let items = openRefs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
            return (.markEpisodes(items), [.unmarkEpisodes(openRefs)])
        }
        let scopeWhen: ScopeMarkWhen = switch when {
        case .now, .release: .now
        case .unknown: .unknown
        case let .date(ms): .date(ms)
        }
        let undo: [SeriesMarkCommand] = openRefs.isEmpty ? [] : [.unmarkEpisodes(openRefs)]
        return (.markScope(seasonNumber: season, when: scopeWhen), undo)
    }
}

extension SeriesHistory.SeasonGroup {
    /// Computes both the preview pill text and the commit refs for one
    /// drag-to-paint run across `episodes`, eliminating duplicated filtering.
    public func paintPlan(
        mode: HistoryEditMode,
        from: Int,
        to: Int,
        direction: ChipPaintDirection
    ) -> ChipPaintPlan? {
        let span: ClosedRange<Int> = mode == .upTo ? 0...to : min(from, to)...max(from, to)
        let inRun = episodes.enumerated()
            .filter { span.contains($0.offset) && $0.element.isAired }
            .map(\.element)
        guard let first = inRun.first, let last = inRun.last else { return nil }

        let kept = inRun.filter { mode != .upTo || $0.mark != .skipped }
        let unmark = direction == .unmark && mode != .upTo
        let todoItems: [SeriesHistory.EpisodeItem] = if mode == .date {
            unmark ? kept.filter(\.isWatched) : kept
        } else {
            kept.filter { unmark ? $0.isWatched : !$0.isWatched }
        }

        let dateSource = todoItems.isEmpty ? kept : todoItems
        let dateRefs = dateSource.map { Episode.Ref(seasonNumber: seasonNumber, episodeNumber: $0.episodeNumber) }
        let todoRefs = todoItems.map { Episode.Ref(seasonNumber: seasonNumber, episodeNumber: $0.episodeNumber) }

        let rangeSource = kept.isEmpty ? inRun : kept
        let rangeRefs = rangeSource.map { Episode.Ref(seasonNumber: seasonNumber, episodeNumber: $0.episodeNumber) }
        let rangeText = Episode.Ref.codeRange(rangeRefs)

        let shortFirst = Episode.Ref(seasonNumber: seasonNumber, episodeNumber: first.episodeNumber).shortCode
        let shortLast = Episode.Ref(seasonNumber: seasonNumber, episodeNumber: last.episodeNumber).shortCode
        let shortRange = first.episodeNumber == last.episodeNumber ? shortFirst : "\(shortFirst)–\(shortLast)"

        let durationMinutes = todoItems.reduce(0) { $0 + $1.runtime }

        let previewText: String
        if todoItems.isEmpty {
            previewText = "\(shortRange) · \(unmark ? "nothing to unmark" : "already watched")"
        } else {
            let verb = mode == .date ? "Date" : unmark ? "Unmark" : "Mark"
            let word = todoItems.count == 1 ? "episode" : "episodes"
            let durationPart = durationMinutes > 0 ? " · \(DurationFormat.minutes(durationMinutes))" : ""
            let suffix = mode == .upTo ? " · up to here" : ""
            previewText = "\(verb) \(shortRange) · \(todoItems.count) \(word)\(durationPart)\(suffix)"
        }

        return ChipPaintPlan(
            span: span,
            direction: unmark ? .unmark : .mark,
            todo: todoRefs,
            dateRefs: dateRefs,
            rangeText: rangeText,
            previewText: previewText,
            durationMinutes: durationMinutes
        )
    }
}

extension SeriesHistory.EpisodeItem {
    /// Status copy shown in `WatchHistorySheet`'s `DetailLine` and `InlineDatePanel`.
    public func statusLine(now: Date = .now) -> String {
        if !isAired {
            return airDateText.isEmpty ? "Not aired yet" : "Airs \(airDateText)"
        }
        if mark == .skipped { return "Skipped" }
        if isWatched {
            if dateUnknown || watchedAt == nil {
                return "Watched · don’t remember when"
            }
            if let ms = watchedAt {
                let when = RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: now, capital: false)
                return "Watched \(when)"
            }
        }
        return "Not watched yet"
    }

    /// Which quick choice in `InlineDatePanel` currently matches this episode.
    public func activeDateChoice(
        now: Date = .now,
        calendar: Calendar = WatchDateCalendar.mondayCalendar()
    ) -> WatchDateChoice? {
        if mark == .skipped { return .skipped }
        guard isWatched else { return nil }
        if dateUnknown || watchedAt == nil { return .unknown }
        guard let ms = watchedAt else { return nil }
        let watched = Date(timeIntervalSince1970: Double(ms) / 1000)
        if calendar.isDate(watched, inSameDayAs: now) { return .now }
        if let yesterday = calendar.date(byAdding: .day, value: -1, to: now),
           calendar.isDate(watched, inSameDayAs: yesterday) {
            return .yesterday
        }
        let weekend = WatchDateCalendar.lastWeekend(before: now, calendar: calendar)
        if calendar.isDate(watched, inSameDayAs: weekend) { return .weekend }
        if !airDate.isEmpty,
           let releaseDate = WatchDateCalendar.parseISODay(airDate),
           calendar.isDate(watched, inSameDayAs: releaseDate) {
            return .release
        }
        return nil
    }

    /// Previous `MarkWhen` value to restore on undo after changing an episode's date.
    public var previousWhen: MarkWhen? {
        guard isWatched else { return nil }
        if dateUnknown || watchedAt == nil { return .unknown }
        if let ms = watchedAt { return .date(ms) }
        return .now
    }
}
