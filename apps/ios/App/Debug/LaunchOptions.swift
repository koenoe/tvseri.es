#if DEBUG
import Foundation
import SwiftUI

/// Where the app starts, for screenshots and snapshots: Debug's launch
/// arguments (`-TVSSearch <query>`, `-TVSOpenSeries <id>`), or a test's.
struct LaunchOptions: Equatable {
    var searchQuery: String?
    var openSeries: Int?

    static var fromArguments: LaunchOptions {
        let arguments = ProcessInfo.processInfo.arguments
        func value(_ flag: String) -> String? {
            guard let index = arguments.firstIndex(of: flag), arguments.indices.contains(index + 1) else { return nil }
            return arguments[index + 1]
        }
        return LaunchOptions(searchQuery: value("-TVSSearch"), openSeries: value("-TVSOpenSeries").flatMap(Int.init))
    }
}

extension EnvironmentValues {
    /// Debug only: where the app starts (`LaunchOptions`).
    @Entry var launchOptions = LaunchOptions()
}
#endif
