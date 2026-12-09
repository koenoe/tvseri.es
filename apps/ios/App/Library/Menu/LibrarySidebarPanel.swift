import Core
import SwiftUI

/// Open wide, the sidebar while Calendar or History shows: "Library" back to
/// the menu, the page's name, and the page's own panel (the month grid, the
/// months), always in view beside the page instead of sliding over it.
struct LibrarySidebarPanel: View {
    @Bindable var session: ProfileSession
    let destination: LibraryDestination

    @Environment(LibraryNavigation.self) private var navigation

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Button {
                navigation.showMenu()
            } label: {
                HStack(spacing: Spacing.s4) {
                    GlyphIcon(glyph: .chevronLeft16, size: 14, weight: .medium)
                        .accessibilityHidden(true)
                    Text(.tabLibrary)
                        .kitFont(.bodySm, weight: .medium)
                }
                .foregroundStyle(.white.opacity(0.8))
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 44)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)

            Text(destination.title)
                .kitFont(.display, size: 40, lineHeight: 48)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .accessibilityAddTraits(.isHeader)

            ScrollView {
                panel
                    .padding(.horizontal, Spacing.s12)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        }
        .padding(EdgeInsets(top: Spacing.s12, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12))
    }

    // Open wide the panel stays: a pick shows on the page beside it.
    @ViewBuilder private var panel: some View {
        switch destination {
        case .calendar: LibraryCalendarPanel(session: session) {}
        case .history: LibraryHistoryPanel(session: session) {}
        default: EmptyView()
        }
    }
}
