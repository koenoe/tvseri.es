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

    /// `date`: when the panel opened, the time "Just now" gives.
    public func detail(at date: Date, timeZone: TimeZone = .current) -> String {
        switch self {
        case .now: "Dated today, \(RelativeDate.clock(date, timeZone: timeZone)) · counts in Stats"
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

    /// The picker answer it is, for the toast's words (`MarkVia`).
    public var choice: MarkVia.When {
        switch self {
        case .now: .now
        case .release: .release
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
        return targets.flatMap { $0.refs(where: \.isOpen) }
    }

    /// Aired, unwatched, non-skipped episodes strictly before `target` within the
    /// same regular season (`S00` specials never prompt for earlier episodes).
    public func openEpisodes(before target: Episode.Ref) -> [Episode.Ref] {
        guard target.seasonNumber > 0,
              let season = seasons.first(where: { $0.seasonNumber == target.seasonNumber }) else {
            return []
        }
        return season.refs { $0.isOpen && $0.episodeNumber < target.episodeNumber }
    }

    /// "I'm up to…"'s Save: the up-to plan for `target` from this one
    /// history (the one the form drew): the mark first, the unmark only
    /// once it saved. Nil when there is nothing to change. `omitWhen`: the
    /// press offers no date (the welcome), so its toast names none.
    public func upToPress(target: Episode.Ref?, when: UpToWhen, omitWhen: Bool = false) -> MarkPlan? {
        let plan = upToPlan(target: target)
        guard let target, !plan.isEmpty else { return nil }
        var commands: [SeriesMarkCommand] = []
        if !plan.mark.isEmpty {
            commands.append(.markEpisodes(plan.mark.map { .init(ref: $0, when: when.markWhen) }))
        }
        if !plan.unmark.isEmpty {
            commands.append(.unmarkEpisodes(plan.unmark))
        }
        // The server words the whole press from the mark ("Marked up to
        // S03E05 · Just now · unmarked …"); an unmark alone says so itself.
        return MarkPlan(commands: commands, via: plan.mark.isEmpty ? nil : .markUpTo(target, when: when.choice, omitWhen: omitWhen))
    }

    /// Computes the "I'm up to…" plan for `target`.
    public func upToPlan(target: Episode.Ref?) -> UpToPlan {
        guard let target else { return UpToPlan(target: nil, mark: [], unmark: []) }
        var mark: [Episode.Ref] = []
        var unmark: [Episode.Ref] = []
        for season in regularSeasons {
            mark += season.refs(where: \.isOpen).filter { $0 <= target }
            if season.seasonNumber == target.seasonNumber {
                unmark = season.refs(where: \.isWatched).filter { $0 > target }
            }
        }
        return UpToPlan(target: target, mark: mark, unmark: unmark)
    }

    /// All aired, non-skipped episodes in `seasonNumber` (for re-dating a whole season).
    public func airedNonSkippedEpisodes(inSeason seasonNumber: Int) -> [Episode.Ref] {
        seasons
            .filter { $0.seasonNumber == seasonNumber }
            .flatMap { $0.refs { $0.isAired && $0.mark != .skipped } }
    }

    /// Dates a whole season (every aired episode not skipped, as web
    /// `useSeasonSection.ts`) or the open episodes of the whole series with
    /// a picker answer, the toast naming the scope.
    public func scopeDatePlan(season: Int?, pick: DatePick) -> MarkPlan? {
        let refs = season.map { airedNonSkippedEpisodes(inSeason: $0) } ?? openEpisodes(inSeason: nil)
        guard !refs.isEmpty else { return nil }
        return MarkPlan(
            commands: [.markEpisodes(refs.map { .init(ref: $0, when: pick.when) })],
            via: .markEpisodes(when: pick.choice, seasonNumber: season, wholeSeries: season == nil)
        )
    }
}

extension SeriesHistory.SeasonGroup {
    func refs(where isIncluded: (SeriesHistory.EpisodeItem) -> Bool) -> [Episode.Ref] {
        refs(of: episodes.filter(isIncluded))
    }

    private func refs(of episodes: [SeriesHistory.EpisodeItem]) -> [Episode.Ref] {
        episodes.map { Episode.Ref(seasonNumber: seasonNumber, episodeNumber: $0.episodeNumber) }
    }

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
            todo: refs(of: todoItems),
            dateRefs: refs(of: todoItems.isEmpty ? kept : todoItems),
            rangeText: Episode.Ref.codeRange(refs(of: kept.isEmpty ? inRun : kept)),
            previewText: previewText
        )
    }
}

/// What a date panel asks, and the line beneath.
public struct DateQuestion: Sendable, Equatable {
    public var title: String
    public var subtitle: String

    /// One episode's, as the web's picker asks it: "When did you watch E05?"
    /// over "S02E05 · Pilot · Not watched yet".
    public static func episode(_ number: Int, code: String, title: String, status: String) -> DateQuestion {
        DateQuestion(
            title: "When did you watch \(String(format: "E%02d", number))?",
            subtitle: [code, title, status].filter { !$0.isEmpty }.joined(separator: " · ")
        )
    }
}

extension SeriesHistory {
    /// A set's question, by its scope's name ("Season 2", "E03–E07"). A set
    /// of one asks about its episode, so it never reads "all 1 episodes".
    public func dateQuestion(of refs: [Episode.Ref], in scope: String, noun: String = "episodes", now: Date = .now) -> DateQuestion {
        if refs.count == 1, let ref = refs.first,
           let item = seasons.first(where: { $0.seasonNumber == ref.seasonNumber })?.episodes.first(where: { $0.episodeNumber == ref.episodeNumber }) {
            return item.dateQuestion(now: now)
        }
        return DateQuestion(title: "When did you watch \(scope)?", subtitle: "One date for all \(refs.count) \(noun)")
    }
}

extension SeriesHistory.EpisodeItem {
    public func dateQuestion(now: Date = .now) -> DateQuestion {
        .episode(episodeNumber, code: code, title: title, status: statusLine(now: now))
    }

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
        return WatchDateCalendar.choice(at: watchedAt.map(Double.init), unknown: dateUnknown, airDate: airDate, now: now, calendar: calendar)
    }
}
