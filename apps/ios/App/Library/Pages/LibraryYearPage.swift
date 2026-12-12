import Core
import SwiftUI

/// The Library's Your year: the whole year (the hub's glance opens it),
/// headed by the year's own glance ("2026"), as the web names it once.
/// Its actions are toolbar items (owner, 10 Dec: no pills, no Share in the
/// page): Share where the year has its card, first after Back as on Series
/// and Person (owner, 11 Dec), then Filter (its sheet holds the years and the
/// series' sort), in every pose.
struct LibraryYearPage: View {
    let session: ProfileSession

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var windowWide
    @Environment(\.libraryIsOwner) private var isOwner
    @Environment(\.librarySidebarBeside) private var sidebarBeside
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
                        .environment(\.kitWide, ProfileStatsView.wideForm(windowWide: windowWide, sidebarBeside: sidebarBeside, column: column))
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
        .tabToolbar { actions }
    }

    /// Both mounted from the first frame, here and not in the stats view,
    /// which waits for the column's width. Share for the picked year where it
    /// has its card (the web's `hasShareCard`): the year card's link, through
    /// the one `ShareToolbarItem` Series and Person use, disabled until the
    /// year lands and hidden for a year with no card. Filter is live once a
    /// year has landed.
    @ToolbarContentBuilder private var actions: some ToolbarContent {
        let shown = session.stats ?? ProfileStatsView.placeholder(year: session.selectedStatsYear, currentYear: session.currentYear)
        let url = ProfileStatsView.shareURL(shown, model: model)
        let year = String(shown.year)
        ShareToolbarItem(
            url: session.stats == nil ? nil : url,
            accessibilityLabel: isOwner ? "Share your \(year)" : "Share @\(session.username)’s \(year)",
            isHidden: url == nil
        )
        LibraryFilterToolbarItem(isEnabled: !(session.anyStats?.years.isEmpty ?? true)) {
            presenter.open(.statsYears)
        }
    }
}
