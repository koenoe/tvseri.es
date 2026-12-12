import Foundation
import Observation

/// The year in series' phone scroller: its offset, which moves every scroll
/// frame, and the window drawn from it (`StatsTimelineMath.PhoneWindow`),
/// which moves at week edges. Only the minimap's zoom window reads `x`; the
/// section, its pinned overlay and VoiceOver read `window`, so a scroll frame
/// redraws one small rectangle rather than the section (perf audit 9 Dec,
/// item 12). Observation notifies on every write, equal or not, so each is
/// written only when it changes.
@MainActor
@Observable
public final class StatsGanttScroll {
    public private(set) var x: Double = 0
    public private(set) var window = StatsTimelineMath.PhoneWindow(offsetX: 0, viewportWidth: 0, maxScroll: 0)

    public init() {}

    /// Every path that moves the scroller comes here: the scroll itself, a
    /// scrub on the minimap, the opening quarter and a new viewport width.
    public func move(to x: Double, viewportWidth: Double, maxScroll: Double) {
        if self.x != x { self.x = x }
        let next = StatsTimelineMath.PhoneWindow(offsetX: x, viewportWidth: viewportWidth, maxScroll: maxScroll)
        if window != next { window = next }
    }
}
