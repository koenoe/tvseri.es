import SwiftUI

extension View {
    /// The web's poll of a running sync (`syncPoll.ts`): while a run waits
    /// or runs, the page is on screen and the app in the foreground, the
    /// page reads itself again 5 s apart in the run's first minute, then
    /// 30 s apart. One task per page, gone with it; each read revalidates
    /// with the kept ETag, so an unchanged page costs a 304 and no redraw.
    /// `delay` is the web's; a test shortens it to watch the poll stop.
    func connectionSyncPoll(
        running: Double?,
        delay: @escaping (TimeInterval) -> Duration = ConnectionSyncPollDelay.after,
        read: @escaping @MainActor () async -> Void
    ) -> some View {
        modifier(ConnectionSyncPoll(running: running, delay: delay, read: read))
    }
}

private struct ConnectionSyncPoll: ViewModifier {
    /// When the earliest run under way was asked for (epoch ms); nil: none
    let running: Double?
    let delay: (TimeInterval) -> Duration
    let read: @MainActor () async -> Void

    @Environment(\.scenePhase) private var phase

    private struct Key: Equatable {
        let running: Double?
        let active: Bool
    }

    func body(content: Content) -> some View {
        content.task(id: Key(running: running, active: phase == .active)) {
            guard let running, phase == .active else { return }
            while !Task.isCancelled {
                let elapsed = Date.now.timeIntervalSince1970 - running / 1000
                do {
                    try await Task.sleep(for: delay(elapsed))
                } catch {
                    return
                }
                await read()
            }
        }
    }
}

/// The web's `pollDelay`: quick while a run starts, then easy
nonisolated enum ConnectionSyncPollDelay {
    static func after(_ elapsed: TimeInterval) -> Duration {
        elapsed < 60 ? .seconds(5) : .seconds(30)
    }
}
