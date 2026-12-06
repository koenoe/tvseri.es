import SwiftUI

/// The Discover tab, a placeholder until Discover is built: its page name and
/// one line. Nothing sits top right (Menu · top-right per screen).
struct DiscoverRoot: View {
    var body: some View {
        NavigationStack {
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
            .background(Color(.ground))
            // For VoiceOver and the app switcher; the page draws its own.
            .navigationTitle(Text(.tabDiscover))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .seriesNavigation()
        }
    }
}
