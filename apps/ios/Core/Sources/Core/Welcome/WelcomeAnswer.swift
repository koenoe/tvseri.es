import Foundation

/// What a welcome card answers for one series: the watching step's ("I'm
/// up to…" with the episode tapped, Just started, Remove, or Watchlist for
/// a series not out yet) and the watched step's, which is history (owner
/// decision 16 Dec 2026): All of it as `seenAll` (a tile's tap too), and
/// the stops that put it on Stopped, "Stopped after Sn" for a season (the
/// last aired season is all of it) and, for a series of one season,
/// "Stopped part way…" at an episode. The web's `WelcomeAnswer`
/// (`lib/welcome/answers.ts`).
public enum WelcomeAnswer: Sendable, Equatable {
    case started
    case upTo(Episode.Ref)
    case seenAll
    /// Watched: stopped after season n.
    case season(Int)
    /// Watched: stopped after this episode.
    case stoppedAt(Episode.Ref)
    case remove
    case watchlist

    /// Whether the card's picker asks for an episode: always on Watching,
    /// and on Watched for a series of one season, which has no season stop
    /// ("Stopped part way…"); else Watched asks for a season. The web's
    /// `picksEpisode` (`lib/welcome/answers.ts`).
    public static func picksEpisode(on part: SetupPart, seasons: [Int]) -> Bool {
        part == .watching || seasons.count == 1
    }

    /// Whether Watched offers a stop beside All of it, and so its note: any
    /// series with a season to offer.
    public static func stops(on part: SetupPart, seasons: [Int]) -> Bool {
        part == .watched && !seasons.isEmpty
    }

    /// The answer an episode picked in the card's picker stands for: up to
    /// it on Watching, stopped after it on Watched.
    public static func episode(_ ref: Episode.Ref, on part: SetupPart) -> WelcomeAnswer {
        part == .watched ? .stoppedAt(ref) : .upTo(ref)
    }
}

extension SeriesHistory {
    /// The watched step's season stops: every regular season with an aired episode.
    public var seasonsToOffer: [Int] {
        regularSeasons
            .filter { season in season.episodes.contains(where: \.isAired) }
            .map(\.seasonNumber)
            .sorted()
    }

    /// An answer as the existing marking path writes it, by the series'
    /// marks now: nil when it changes nothing. Every mark is undated ("I
    /// don't remember") and its toast names no date, as the welcome offers
    /// none (the web's `omitWhen`). Just started marks the first aired episode alone
    /// (the one write that puts a series on Watching); a season stop is
    /// stopped after that season's last aired episode, all of it for the
    /// last aired season; Remove unmarks the regular episodes, or takes a series with
    /// none watched off the watchlist (the web's `writeFor`).
    public func welcomePlan(_ answer: WelcomeAnswer, watchlisted: Bool) -> MarkPlan? {
        switch resolved(answer) {
        case .started:
            guard let first = airedRegular.first else { return nil }
            return upToPress(target: first, when: .unknown, omitWhen: true)
        case let .upTo(ref):
            return upToPress(target: ref, when: .unknown, omitWhen: true)
        case .seenAll:
            return seenAll
        case let .season(number):
            guard let last = airedRegular.last(where: { $0.seasonNumber == number }) else { return seenAll }
            return stopPlan(after: last)
        case let .stoppedAt(ref):
            return stopPlan(after: ref)
        case .remove:
            if regularSeasons.contains(where: { $0.episodes.contains(where: \.isWatched) }) {
                return MarkPlan(commands: [.unmarkScope(seasonNumber: nil)])
            }
            return watchlisted ? MarkPlan(commands: [.setInList(list: .watchlist, value: false)]) : nil
        case .watchlist:
            return watchlisted ? nil : MarkPlan(commands: [.setInList(list: .watchlist, value: true)])
        }
    }

    /// The answer as it writes: a stop at the end of what has aired (the
    /// last aired season, or its last episode) is All of it. The plan and
    /// the tile drawn before the answer both follow it, so a stop that
    /// writes All of it never shows as a stop.
    public func resolved(_ answer: WelcomeAnswer) -> WelcomeAnswer {
        switch answer {
        case let .season(number) where number >= (seasonsToOffer.last ?? 0):
            .seenAll
        case let .stoppedAt(ref) where ref == airedRegular.last:
            .seenAll
        default:
            answer
        }
    }

    /// Up to `ref`, then Stopped, in one write (`stop-at`): a partial watch
    /// picked on Watched. Its Undo takes back the marks and the stop.
    private func stopPlan(after ref: Episode.Ref) -> MarkPlan {
        MarkPlan(commands: [.stopAt(ref)])
    }

    private var seenAll: MarkPlan? {
        guard case let .run(plan) = scopePlan(season: nil, when: .unknown, intent: .mark, via: .markSeen) else { return nil }
        return plan
    }

    private var airedRegular: [Episode.Ref] {
        regularSeasons.flatMap { season in
            season.episodes.filter(\.isAired).map { Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: $0.episodeNumber) }
        }
    }
}
