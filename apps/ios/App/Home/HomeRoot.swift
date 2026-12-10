import Core
import SwiftUI

/// The Home tab's root: Home in its navigation stack, which pushes series
/// pages. Nothing sits top right: the Spotlight's art owns the first screen.
/// Exposes whether a pushed route covers Home so Spotlight holds immediately
/// on push and resumes on back without a timer.
struct HomeRoot: View {
    private let externalPath: Binding<NavigationPath>?
    private let onOpenLibrary: (LibraryDestination) -> Void
    private let onOpenHistory: (ProfileWatchSource?) -> Void
    @State private var localPath = NavigationPath()

    init(
        path: Binding<NavigationPath>? = nil,
        onOpenLibrary: @escaping (LibraryDestination) -> Void = { _ in },
        onOpenHistory: @escaping (ProfileWatchSource?) -> Void = { _ in }
    ) {
        self.externalPath = path
        self.onOpenLibrary = onOpenLibrary
        self.onOpenHistory = onOpenHistory
    }

    var body: some View {
        let binding = externalPath ?? $localPath
        NavigationStack(path: binding) {
            HomeScreen(onOpenLibrary: onOpenLibrary, onOpenHistory: onOpenHistory)
                // For VoiceOver and the app switcher; Home draws no title,
                // the Spotlight owns its top (as the web's).
                .navigationTitle(Text(.tabHome))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .seriesNavigation()
                .landingNavigation(path: binding)
                .memberNavigation(path: binding)
        }
        .ignoresSafeArea(.keyboard)
        .environment(\.homeStackCovered, !binding.wrappedValue.isEmpty)
    }
}

extension EnvironmentValues {
    /// True while Home's navigation stack has a pushed destination covering it.
    @Entry var homeStackCovered = false
    /// True while the Search overlay covers the active tab.
    @Entry var searchOverlayOpen = false
}
