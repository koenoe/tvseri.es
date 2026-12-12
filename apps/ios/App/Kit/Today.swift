import Core
import SwiftUI

extension EnvironmentValues {
    /// Now, for day-relative words ("Tonight", "Fri · in 3 days", a
    /// premiere's stub): the app's one `DayClock`, moving only when the UTC
    /// day does. A view outside the app's root (a test) reads the moment it
    /// draws.
    @Entry var today: Date = .now
}

/// Keeps the app's `DayClock` on the UTC day: a check each minute and on
/// coming back to the foreground (the web's `dayClock.ts`), its `now` handed
/// down as `\.today`.
struct DayClockTicker: ViewModifier {
    @Environment(\.scenePhase) private var scenePhase
    @State private var clock = DayClock()

    func body(content: Content) -> some View {
        content
            .environment(\.today, clock.now)
            .task {
                while !Task.isCancelled {
                    try? await Task.sleep(for: .seconds(60))
                    clock.tick()
                }
            }
            .onChange(of: scenePhase) { _, phase in
                if phase == .active { clock.tick() }
            }
    }
}
