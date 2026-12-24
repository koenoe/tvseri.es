import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// A series page's hero open wide on a stack with nothing beside it, as from
/// Home: the frame a series opened from the Library must take.
@MainActor
enum PlainStackHero {
    @Observable
    final class StackPath {
        var path = NavigationPath()
    }

    static func frame(_ route: SeriesRoute, _ model: AppModel) async throws -> CGRect {
        SnapshotFrames.clearMounted()
        let home = StackPath()
        let window = try SnapshotWindow.show(
            NavigationStack(path: Bindable(home).path) {
                Color.clear.seriesNavigation().landingNavigation(path: Bindable(home).path)
            }
            .environment(model),
            in: SnapshotWindow.wide
        )
        defer { window.isHidden = true }
        home.path.append(route)
        #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["hero"] != nil }, limit: 400), "no series from a plain stack")
        await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["hero"] })
        return try #require(SnapshotFrames.frames["hero"])
    }
}
