import Core
import SwiftUI

/// The sidebar while Calendar, History or Your year shows: "Library" back
/// to the menu and the page's own panel (Calendar's months; History's Came
/// from and Jump to; Your year's years).
/// Open wide it stays beside the page; held tall it slides over the page
/// from the leading button and slides away on a pick. The page's name is
/// the page's own title only, as the web's desktop sidebar never repeats
/// it (10 Dec: open wide "History" showed twice).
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

            ScrollView {
                panel
                    .padding(.horizontal, Spacing.s12)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        }
        .padding(EdgeInsets(top: Spacing.s12, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12))
    }

    @ViewBuilder private var panel: some View {
        switch destination {
        case .calendar: LibraryCalendarPanel(session: session) { navigation.panelPicked() }
        case .history: LibraryHistoryPanel(session: session) { navigation.panelPicked() }
        case .year: LibraryYearsPanel(session: session) { navigation.panelPicked() }
        default: EmptyView()
        }
    }
}
