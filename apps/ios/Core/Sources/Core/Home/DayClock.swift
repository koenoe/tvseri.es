import Foundation
import Observation

/// The app's one clock for day-relative words ("Tonight", "Fri · in 3
/// days", a premiere stub): `now` moves only when the UTC day changes, so
/// a page left open past midnight moves on without redrawing every minute
/// (the web's `dayClock.ts`). The app ticks it each minute and on return to
/// the foreground; views read `now` instead of `Date.now`.
@MainActor
@Observable
public final class DayClock {
    public private(set) var now: Date

    public init(now: Date = .now) {
        self.now = now
    }

    /// Moves `now` to `date` when it's on another UTC day.
    public func tick(_ date: Date = .now) {
        guard !RelativeDate.sameUTCDay(date, now) else { return }
        now = date
    }
}

extension Home {
    /// Home as seen on `now`'s UTC day: no premiere that already aired, in
    /// the Premieres row or the Countdown feature (the web's `onDay`; the
    /// answer can be a day old in a cache), so neither says "Tonight" for
    /// yesterday's.
    public func onDay(_ now: Date) -> Home {
        var home = self
        home.sections = sections.map { section in
            var section = section
            if section.kind == .premieres {
                section.items = section.items.filter { Self.notAired($0, now: now) }
            }
            if var countdown = section.feature?.countdown {
                let kept = countdown.items.indices.filter { Self.notAired(countdown.items[$0], now: now) }
                countdown.links = countdown.links.map { links in kept.compactMap { links.indices.contains($0) ? links[$0] : nil } }
                countdown.items = kept.map { countdown.items[$0] }
                section.feature?.countdown = countdown
            }
            return section
        }
        return home
    }

    private static func notAired(_ tile: Tile, now: Date) -> Bool {
        (RelativeDate.daysTo(airDate: tile.airDate, now: now) ?? 0) >= 0
    }
}
