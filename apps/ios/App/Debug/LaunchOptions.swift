#if DEBUG
import Core
import Foundation
import SwiftUI

/// Where the app starts, for screenshots and snapshots: Debug's launch
/// arguments (`-TVSOpenSeries <id>`, and with it `-TVSOpenEpisode
/// <season>:<episode>` or `-TVSOpenSheet credits|synopsis|remote` for one
/// of its sheets; `-TVSOpenSettings list|<section>|<connected app>`), or a
/// test's.
struct LaunchOptions: Equatable {
    var openSeries: Int?
    /// The series page's sheet to open once the series is in.
    var openSheet: SeriesSheet?
    /// Settings at its list, a section, or a connected app's pass.
    var openSettings: String?

    static var fromArguments: LaunchOptions {
        let arguments = ProcessInfo.processInfo.arguments
        func value(_ flag: String) -> String? {
            guard let index = arguments.firstIndex(of: flag), arguments.indices.contains(index + 1) else { return nil }
            return arguments[index + 1]
        }
        let episode = value("-TVSOpenEpisode")?.split(separator: ":").compactMap { Int($0) }
        let sheet: SeriesSheet? = switch value("-TVSOpenSheet") {
        case "credits": .credits
        case "synopsis": .storyline
        case "remote": .remote
        default: episode.flatMap { $0.count == 2 ? .episode(Episode.Ref(seasonNumber: $0[0], episodeNumber: $0[1])) : nil }
        }
        return LaunchOptions(openSeries: value("-TVSOpenSeries").flatMap(Int.init), openSheet: sheet, openSettings: value("-TVSOpenSettings"))
    }
}

extension EnvironmentValues {
    /// Debug only: where the app starts (`LaunchOptions`).
    @Entry var launchOptions = LaunchOptions()
}
#endif
