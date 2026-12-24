import Foundation

extension SeriesMutations {
    /// Draws a write on a season: its line, its tiles and its Next up.
    static func apply(
        _ command: SeriesMarkCommand,
        to season: inout Season,
        nextEpisode: Episode.Ref? = nil,
        ownsNextUp: Bool = true,
        now: Date = .now
    ) {
        season.draw(marking(command, nextEpisode: nextEpisode, now: now), ownsNextUp: ownsNextUp)
    }
}
