import Core
import SwiftUI

/// The Library open wide: the sidebar's menu (`X-hub-root`'s frosted panel)
/// beside the page it shows. Rows with glyphs and counts, the shown page
/// marked, Your profile at the foot.
struct LibraryMenu: View {
    let facts: LibraryMenuFacts

    @Environment(LibraryNavigation.self) private var navigation

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.tabLibrary)
                .kitFont(.display, size: 40, lineHeight: 48)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .accessibilityAddTraits(.isHeader)

            ScrollView {
                VStack(spacing: LibraryMenuRow.spacing) {
                    ForEach(LibraryDestination.menu, id: \.self) { destination in
                        row(destination)
                    }
                }
            }
            .scrollIndicators(.hidden)
            // Search's keyboard comes up over the page, never into it (DESIGN.md).
            .ignoresSafeArea(.keyboard)
            .scrollBounceBehavior(.basedOnSize)

            row(.profile)
        }
        .padding(EdgeInsets(top: Spacing.s24, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12))
    }

    private func row(_ destination: LibraryDestination) -> some View {
        LibraryMenuRow(
            destination: destination,
            style: .sidebar(selected: navigation.shown == destination),
            subtitle: destination == .upNext || destination == .profile ? facts.subtitles[destination] : nil,
            count: facts.counts[destination]
        ) {
            navigation.select(destination)
        }
    }
}
