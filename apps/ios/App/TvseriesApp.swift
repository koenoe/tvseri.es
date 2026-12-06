import Core
import SwiftUI

@main
struct TvseriesApp: App {
    /// Built once at launch; the shell (slice 1) reads it. `nil` only for a
    /// misconfigured build, which the app's tests catch.
    private let services = AppServices.live()
    private let diagnostics = DiagnosticsLog()

    var body: some Scene {
        WindowGroup {
            PlaceholderView()
                .task { await diagnostics.run() }
        }
    }
}
