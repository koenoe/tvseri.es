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
    /// Home as seen on `now`'s UTC day: no premiere that already aired in
    /// the Premieres row (the web's `onDay`; the answer can be a day old in
    /// a cache), so none says "Tonight" for yesterday's.
    public func onDay(_ now: Date) -> Home {
        var home = self
        for index in sections.indices where sections[index].kind == .premieres {
            home.sections[index].items.removeAll { (RelativeDate.daysTo(airDate: $0.airDate, now: now) ?? 0) < 0 }
        }
        return home
    }
}
