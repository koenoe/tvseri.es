import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// The poll of a run under way stops the moment any of its three
    /// conditions goes: the run ends, the app leaves the foreground, the page
    /// leaves the screen; and comes back with the foreground. Its delay
    /// shortened to 20 ms so a stop shows in a fraction of a second.
    @MainActor
    @Suite struct ConnectionSyncPollTests {
        @Observable final class Probe {
            var running: Double? = Date.now.timeIntervalSince1970 * 1000
            var phase: ScenePhase = .active
            var shown = true
            var reads = 0
        }

        struct Host: View {
            let probe: Probe

            var body: some View {
                if probe.shown {
                    Color.clear
                        .connectionSyncPoll(running: probe.running, delay: { _ in .milliseconds(20) }) {
                            probe.reads += 1
                        }
                        .environment(\.scenePhase, probe.phase)
                }
            }
        }

        private func polling(_ probe: Probe) async throws -> UIWindow {
            let pose = SnapshotWindow.closed
            let window = try SnapshotWindow.show(Host(probe: probe), in: pose)
            try await Task.sleep(for: .milliseconds(300))
            #expect(probe.reads >= 3, "the poll never ran: \(probe.reads) reads")
            return window
        }

        /// The reads over the next 300 ms, once a change has landed
        private func readsAfter(_ probe: Probe) async throws -> Int {
            try await Task.sleep(for: .milliseconds(50))
            let before = probe.reads
            try await Task.sleep(for: .milliseconds(300))
            return probe.reads - before
        }

        @Test func theRunsEndStopsThePoll() async throws {
            let probe = Probe()
            let window = try await polling(probe)
            defer { window.isHidden = true }
            probe.running = nil
            #expect(try await readsAfter(probe) == 0)
        }

        @Test func theBackgroundStopsThePollAndTheForegroundBringsItBack() async throws {
            let probe = Probe()
            let window = try await polling(probe)
            defer { window.isHidden = true }
            probe.phase = .background
            #expect(try await readsAfter(probe) == 0)
            probe.phase = .inactive
            #expect(try await readsAfter(probe) == 0)
            probe.phase = .active
            #expect(try await readsAfter(probe) >= 3)
        }

        @Test func leavingThePageStopsThePoll() async throws {
            let probe = Probe()
            let window = try await polling(probe)
            defer { window.isHidden = true }
            probe.shown = false
            #expect(try await readsAfter(probe) == 0)
        }

        /// The web's `pollDelay`: 5 s in a run's first minute, then 30 s
        @Test func thePollIsQuickWhileARunStartsThenEasy() {
            #expect(ConnectionSyncPollDelay.after(0) == .seconds(5))
            #expect(ConnectionSyncPollDelay.after(59) == .seconds(5))
            #expect(ConnectionSyncPollDelay.after(60) == .seconds(30))
        }
    }
}
