import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The splash waits for Home's answer up to its ceiling, then lets go
    /// without cancelling the fetch: a slow answer still lands and Home
    /// draws it, never a second round trip or an empty Home (9 Dec: a
    /// timeout race cancelled `home` and `homeMe` on a slow network).
    @MainActor
    struct LaunchSplashTests {
        @Test func aSlowHomeOutlivesTheSplash() async throws {
            let model = DemoServices.model(.signedOut, latency: .milliseconds(1600))
            let finished = Flag()
            let window = try SnapshotWindow.show(
                LaunchSplashOverlay { finished.value = true }.environment(model),
                in: SnapshotWindow.closed
            )
            defer { window.isHidden = true }

            for _ in 0..<40 where !finished.value {
                try await Task.sleep(for: .milliseconds(50))
            }
            #expect(finished.value, "The splash held past its ceiling")
            #expect(model.stored(.home) == nil, "Home answered before the splash let go: the test proves nothing")

            for _ in 0..<100 where model.stored(.home) == nil {
                try await Task.sleep(for: .milliseconds(50))
            }
            #expect(model.stored(.home) != nil, "The splash cancelled Home's fetch when it let go")
        }

        private final class Flag {
            var value = false
        }
    }
}
