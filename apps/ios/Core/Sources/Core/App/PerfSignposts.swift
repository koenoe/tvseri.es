import Foundation
import os

/// The intervals the smoothness suite reads on the device
/// (`XCTOSSignpostMetric(subsystem:category:name:)`), in every build: a
/// signpost nobody records costs next to nothing. Each ends after the next
/// frame, so it covers the commit that draws the change, not only the write.
public enum PerfSignposts {
    public static let subsystem = "es.tvseri.app"
    public static let category = "Perf"

    /// A mark: from the press to the frame that shows it (`SeriesStore.start`).
    public static let mark: StaticString = "Mark"
    /// A mark's answer: from its arrival to the frame that draws it, its
    /// decode and keeping on the device off the main thread
    /// (`AppModel.send`).
    public static let markAnswer: StaticString = "Mark answer"
    /// A series page: from its load to the frame that shows its wall
    /// (`SeriesPage.load`), from the device's copy or the server's.
    public static let seriesContent: StaticString = "Series content"

    static let signposter = OSSignposter(subsystem: subsystem, category: category)

    /// Waits for the next frame. The app installs a display-link wait; this
    /// default (tests, a Mac) only yields.
    @MainActor public static var nextFrame: @MainActor () async -> Void = { await Task.yield() }

    @MainActor static func begin(_ name: StaticString) -> OSSignpostIntervalState {
        signposter.beginInterval(name, id: signposter.makeSignpostID())
    }

    @MainActor static func endAfterNextFrame(_ name: StaticString, _ state: OSSignpostIntervalState) {
        Task { @MainActor in
            await nextFrame()
            signposter.endInterval(name, state)
        }
    }
}
