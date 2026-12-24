import SwiftUI

/// A Stats block on its placeholder answer shows no value and no accent
/// (DESIGN.md, Loading: a ghost never shows a value or its colour). Redaction
/// ghosts the words but not shapes, so each chart reads this and draws the
/// web's flat skeleton instead (`YearHeaderSkeleton`, `GenresSkeleton`…):
/// bars all at a third of the chart, tracks without a share, grids and dots
/// in the ghost fill, no cyan, pink or lit white.
nonisolated enum StatsGhost {
    /// The one ghost fill (`Ghost`'s white/5), for canvases and bars.
    static let fill = Color.white.opacity(0.05)

    /// A chart's bars while loading: a third of the chart, as the web's
    /// week ghosts (`h-1/3`).
    static let barShare: CGFloat = 1.0 / 3
}

nonisolated extension [Int] {
    /// A chart's counts at the length it draws: the server sends them whole,
    /// so a short answer only leaves its end empty.
    func padded(to length: Int) -> [Int] {
        Array(prefix(length)) + Array(repeating: 0, count: Swift.max(0, length - count))
    }
}
