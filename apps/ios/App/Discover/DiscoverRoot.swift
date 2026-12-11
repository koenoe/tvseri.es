import Core
import SwiftUI

/// The Discover tab's root: the hub in its navigation stack, which pushes
/// landings, their kinds' indexes and series pages. Nothing sits top right.
struct DiscoverRoot: View {
    private let externalPath: Binding<NavigationPath>?
    @State private var localPath = NavigationPath()

    init(path: Binding<NavigationPath>? = nil) {
        self.externalPath = path
    }

    var body: some View {
        let binding = externalPath ?? $localPath
        NavigationStack(path: binding) {
            DiscoverScreen()
                // For VoiceOver and the app switcher; the page draws its own.
                .navigationTitle(Text(.tabDiscover))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .seriesNavigation()
                .landingNavigation(path: binding, onDiscover: true)
                .memberNavigation()
                .landingNavigation(path: binding, onDiscover: true)
        }
        .ignoresSafeArea(.keyboard)
    }
}
