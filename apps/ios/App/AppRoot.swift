import Core
import SwiftUI

/// The app is the shell, signed in or out, as the website; "Update
/// tvseri.es" replaces it when the server refuses this build. One branch for
/// both session phases, so signing in or out keeps the tab and its stack.
struct AppRoot: View {
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.displayScale) private var displayScale
    @State private var showSplash = LaunchSplashOverlay.shouldShowOnLaunch

    var body: some View {
        ZStack {
            content
            if showSplash {
                LaunchSplashOverlay {
                    showSplash = false
                }
                .zIndex(1000)
            }
        }
        .windowLayout()
        .modifier(DayClockTicker())
        .tint(.white)
        // The press gate's touches (`TouchSpot`).
        .background {
            #if DEMO
            if DemoHomeFlick.enabled {
                DemoHomeFlick().frame(width: 1, height: 1).allowsHitTesting(false)
            }
            #endif
            TouchSpotRecorder()
                .frame(width: 0, height: 0)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        .task(id: scenePhase) {
            if scenePhase == .active { await model.refresh() }
        }
        .task { await TileShadow.prewarm(scale: displayScale) }
    }

    @ViewBuilder private var content: some View {
        if model.phase == .updateRequired {
            UpdateView()
        } else {
            ShellView()
        }
    }
}
