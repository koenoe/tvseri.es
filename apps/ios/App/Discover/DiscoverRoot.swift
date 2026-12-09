import SwiftUI

/// The Discover tab, a placeholder until Discover is built: its page name and
/// one line. Nothing sits top right (Menu · top-right per screen).
struct DiscoverRoot: View {
    private let externalPath: Binding<NavigationPath>?
    @State private var localPath = NavigationPath()

    init(path: Binding<NavigationPath>? = nil) {
        self.externalPath = path
    }

    var body: some View {
        let binding = externalPath ?? $localPath
        NavigationStack(path: binding) {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    Text(.tabDiscover)
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                    Text(.discoverLater)
                        .kitFont(.body)
                        .foregroundStyle(.white.opacity(0.8))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Spacing.page)
                .padding(.top, Spacing.s24)
            }
            .ignoresSafeArea(.keyboard)
            .background(Color(.ground))
            // For VoiceOver and the app switcher; the page draws its own.
            .navigationTitle(Text(.tabDiscover))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .seriesNavigation()
            .memberNavigation(path: binding)
        }
        .ignoresSafeArea(.keyboard)
    }
}
