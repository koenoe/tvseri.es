import Core
import SwiftUI

/// The Library's Your year: the whole year (the hub's glance opens it),
/// headed by the year's own glance ("2026"), as the web names it once.
/// Open wide the sidebar's Years panel picks the year; anywhere else the
/// page's pills and More (the web's phone and tablet form).
struct LibraryYearPage: View {
    let session: ProfileSession

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.librarySidebarHostsPanel) private var sidebarHostsPanel

    private static let top = "library-year-top"

    var body: some View {
        LibraryPageHost(session: session, section: .stats) {
            ScrollViewReader { proxy in
                VStack(alignment: .leading, spacing: 0) {
                    Color.clear
                        .frame(height: Spacing.s16)
                        .id(Self.top)
                        .recordsSnapshotFrame("library-year-top")
                    ProfileStatsView(
                        session: session,
                        toast: presenter.toast,
                        onOpenYears: { presenter.open(.statsYears) },
                        showsYearPills: !sidebarHostsPanel
                    )
                }
                // A picked year opens at its top, as the web's year switch
                // does, its ghosts there until it lands.
                .onChange(of: session.selectedStatsYear) { _, _ in
                    proxy.scrollTo(Self.top, anchor: .top)
                }
            }
        }
        .libraryNavigationTitle("Your year")
    }
}
