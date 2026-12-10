import Core
import SwiftUI

/// The Library's Your year: the whole year (the hub's glance opens it),
/// headed by the year's own glance ("2026"), as the web names it once.
/// Its actions are toolbar items (owner, 10 Dec: no pills, no Share in the
/// page): Share where the year has its card, and Years (the years sheet)
/// wherever the sidebar's Years panel isn't showing.
struct LibraryYearPage: View {
    let session: ProfileSession

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.librarySidebarHostsPanel) private var sidebarHostsPanel
    @Environment(\.kitWide) private var windowWide
    @Environment(\.libraryIsOwner) private var isOwner
    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    /// The detail column's width: narrow beside the sidebar open wide.
    @State private var column: CGFloat?

    private static let top = "library-year-top"

    var body: some View {
        LibraryPageHost(session: session, section: .stats) {
            ScrollViewReader { proxy in
                VStack(alignment: .leading, spacing: 0) {
                    // Measured here, on a row whose size never changes with
                    // the year: measured on the lazy stack itself, a year
                    // switch nudged the scroll by 2 pt.
                    Color.clear
                        .frame(height: Spacing.s16)
                        .id(Self.top)
                        .recordsSnapshotFrame("library-year-top")
                        // Only its wide step is read: one body per flip, not per point.
                        .onGeometryChange(for: CGFloat.self) { $0.size.width >= ProfileStatsView.wideColumn ? ProfileStatsView.wideColumn : 0 } action: { column = $0 }
                    // Drawn once the column is known, so its first frame is
                    // already in its form (the window's wide form, then the
                    // phone's, jumped beside the sidebar).
                    if let column {
                        ProfileStatsView(
                            session: session,
                            toast: presenter.toast
                        )
                        .environment(\.kitWide, ProfileStatsView.wideForm(windowWide: windowWide, column: column))
                    }
                }
                // A picked year opens at its top, as the web's year switch
                // does, its ghosts there until it lands.
                .onChange(of: session.selectedStatsYear) { _, _ in
                    proxy.scrollTo(Self.top, anchor: .top)
                }
            }
        }
        .libraryNavigationTitle(LibraryDestination.year.title(isOwner: isOwner))
        .toolbar { actions }
    }

    /// Mounted from the first frame (the placeholder year says whether its
    /// card exists) and live once the year lands, so nothing pops in late.
    @ToolbarContentBuilder private var actions: some ToolbarContent {
        let bold = legibility == .bold
        if !sidebarHostsPanel {
            ToolbarItem(placement: .primaryAction) {
                Button {
                    presenter.open(.statsYears)
                } label: {
                    Label("Years", glyph: .calendar22, bold: bold)
                }
                .disabled(session.anyStats?.years.isEmpty ?? true)
            }
        }
        let shown = session.stats ?? ProfileStatsView.placeholder(year: session.selectedStatsYear, currentYear: session.currentYear)
        if let url = ProfileStatsView.shareURL(shown, model: model) {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: url) {
                    Label(.share, glyph: .share22, bold: bold)
                }
                .disabled(session.stats == nil)
                .accessibilityLabel("Share \(String(shown.year))")
            }
        }
    }
}
