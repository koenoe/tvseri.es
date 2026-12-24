import Core
import SwiftUI

/// The Home tab's root: Home in its navigation stack, which pushes series
/// pages. Nothing sits top right: the Spotlight's art owns the first screen.
/// Exposes whether a pushed route covers Home so Spotlight holds immediately
/// on push and resumes on back without a timer.
struct HomeRoot: View {
    /// The shell's; its own without one (a snapshot's host).
    var path: Binding<NavigationPath>?
    @State private var localPath = NavigationPath()

    var body: some View {
        let binding = path ?? $localPath
        NavigationStack(path: binding) {
            HomeScreen()
                // For VoiceOver and the app switcher; Home draws no title,
                // the Spotlight owns its top (as the web's).
                .navigationTitle(Text(.tabHome))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .seriesNavigation()
                .memberNavigation()
                .settingsNavigation()
                .landingNavigation(path: binding)
        }
        .ignoresSafeArea(.keyboard)
        .environment(\.homeStackCovered, !binding.wrappedValue.isEmpty)
    }
}

extension EnvironmentValues {
    /// True while a pushed destination (a series, a member's Library) covers Home.
    @Entry var homeStackCovered = false
}
