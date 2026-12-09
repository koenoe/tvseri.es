import Foundation

extension SeriesMutations {
    /// A Continue watching card with a pending write drawn on it; nil once
    /// the write takes the series out of the lane (finished, stopped,
    /// snoozed, waiting, or the season done).
    public static func applying(
        _ command: SeriesMarkCommand,
        to item: HomeMe.ContinueItem,
        now: Date = .now
    ) -> HomeMe.ContinueItem? {
        switch command {
        case .markNext:
            return advance(item, count: 1, markedCode: nil, isSkip: false, now: now)
        case let .markEpisodes(items):
            guard !items.isEmpty else { return item }
            let lastMarked = items.last.map { Episode.Ref.formatCode(season: $0.seasonNumber, episode: $0.episodeNumber) }
            return advance(item, count: items.count, markedCode: lastMarked, isSkip: false, now: now)
        case let .markScope(seasonNumber, _):
            return seasonNumber == nil || seasonNumber == item.season ? nil : item
        case let .unmarkScope(seasonNumber):
            return seasonNumber == nil ? nil : item
        case let .prefs(patch):
            if case let .some(paused) = patch.paused, paused == "stop" || paused == "snooze" { return nil }
            if case .some = patch.waitSeason { return nil }
            if let skip = patch.skip, skip.contains(item.code) {
                return advance(item, count: 1, markedCode: nil, isSkip: true, now: now)
            }
            return item
        case .unmarkEpisodes, .setInList:
            return item
        }
    }

    /// The card the server's Up next answers for it: its progress, the art its own.
    public static func placing(_ upNext: UpNext, on item: HomeMe.ContinueItem) -> HomeMe.ContinueItem {
        var card = item
        let done = upNext.seasonDone ?? upNext.seasonWatched
        card.airDate = upNext.airDate ?? ""
        card.airedCount = done
        card.allOutOn = upNext.allOutOn
        card.code = upNext.code
        card.episode = upNext.episode
        card.episodeTitle = upNext.episodeTitle ?? ""
        card.hasMoreAiredSeasons = (upNext.allOutSeasons ?? []).contains { $0 > upNext.season }
            || (upNext.nextToAir.map { $0.season > upNext.season } ?? false)
        card.isLatest = upNext.isLatest
        card.lastWatchedAt = upNext.lastWatchedAt
        card.lastWatchedCode = upNext.lastWatchedCode
        card.nextAirDate = upNext.nextToAir?.airDate ?? ""
        card.nextSeasonTba = upNext.nextSeasonTba
        card.nextToAir = upNext.nextToAir.map { .init(airDate: $0.airDate, episode: $0.episode, season: $0.season) }
        card.runtime = upNext.runtime ?? 0
        card.season = upNext.season
        card.seasonDone = done
        card.seasonFinale = upNext.seasonFinale
        card.timeLeftMinutes = upNext.timeLeftMinutes.map { Int($0) }
        card.totalCount = upNext.seasonTotal
        card.toWatch = upNext.toWatch
        card.watchedCount = upNext.seasonWatched
        // The web's `airedPercent`: the share of the season out so far.
        if let next = upNext.nextToAir, next.season == upNext.season, upNext.seasonTotal > 0 {
            let aired = next.episode - (upNext.firstEpisodeNumber ?? 1)
            card.airedPercent = (Double(aired) / Double(upNext.seasonTotal) * 100).rounded()
        } else {
            card.airedPercent = 100
        }
        return card
    }

    private static func advance(
        _ item: HomeMe.ContinueItem,
        count: Int,
        markedCode: String?,
        isSkip: Bool,
        now: Date
    ) -> HomeMe.ContinueItem? {
        var item = item
        let previousCode = item.code
        let nextDone = min(item.totalCount, item.seasonDone + count)
        let nextToWatch = max(0, item.toWatch - count)
        item.watchedCount = isSkip ? item.watchedCount : min(item.totalCount, item.watchedCount + count)
        item.airedCount = nextDone
        item.seasonDone = nextDone
        item.toWatch = nextToWatch
        if let mins = item.timeLeftMinutes, item.runtime > 0 {
            item.timeLeftMinutes = max(0, mins - Int((item.runtime * Double(count)).rounded()))
        }
        if nextToWatch == 0 || (nextDone >= item.totalCount && item.totalCount > 0) {
            return nil
        }
        if !isSkip {
            item.lastWatchedCode = markedCode ?? previousCode
            item.lastWatchedAt = now.timeIntervalSince1970 * 1000
        }
        item.episode += count
        item.code = Episode.Ref.formatCode(season: item.season, episode: item.episode)
        item.episodeTitle = "Episode \(item.episode)"
        item.isLatest = false
        return item
    }
}
