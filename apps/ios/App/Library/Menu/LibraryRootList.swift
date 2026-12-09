import Core
import SwiftUI

/// The Library collapsed (closed), as iOS collapses a split view: the root
/// list. Its name, the Up next card (and Paused while there's
/// no card), then a row per destination, each pushing its page.
struct LibraryRootList: View {
    @Bindable var session: ProfileSession
    let facts: LibraryMenuFacts

    @Environment(LibraryNavigation.self) private var navigation

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Text(.tabLibrary)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)

                LibraryHubSections(session: session, placement: .root)

                rows
                    .padding(.horizontal, -Spacing.s12)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, 36)
            .padding(.bottom, Spacing.s40)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden)
        // Search's keyboard comes up over the page, never into it (DESIGN.md).
        .ignoresSafeArea(.keyboard)
        .background(Color(.ground))
    }

    private var rows: some View {
        // Up next leads: the card above it opens its series, as everywhere.
        let destinations = LibraryDestination.menu + [.profile]
        return VStack(spacing: LibraryMenuRow.spacing) {
            ForEach(destinations, id: \.self) { destination in
                LibraryMenuRow(
                    destination: destination,
                    style: .root,
                    subtitle: facts.subtitles[destination],
                    count: facts.counts[destination]
                ) {
                    navigation.select(destination)
                }
            }
        }
    }
}
