import Core
import SwiftUI

/// The Library's Your year: the whole year (the hub's glance opens it), with
/// the year picked from a toolbar pull-down (2026, 2025, 2024 …).
struct LibraryYearPage: View {
    let session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.legibilityWeight) private var legibility

    private static let top = "library-year-top"

    var body: some View {
        LibraryPageHost(session: session, section: .stats) {
            ScrollViewReader { proxy in
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    // The year's own glance says its count: no summary line.
                    LibraryPageTitle(title: "Your year")
                        .id(Self.top)
                        .recordsSnapshotFrame("library-year-title")
                    ProfileStatsView(session: session, toast: presenter.toast, yearInToolbar: true)
                }
                // A picked year opens at its top, as the web's year switch
                // does, its ghosts there until it lands.
                .onChange(of: session.selectedStatsYear) { _, _ in
                    proxy.scrollTo(Self.top, anchor: .top)
                }
            }
        }
        .libraryNavigationTitle("Your year")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                yearMenu
            }
        }
    }

    private var yearMenu: some View {
        let years = session.anyStats?.years.map(\.year) ?? []
        let selection = Binding(
            get: { session.selectedStatsYear },
            set: { year in
                session.selectedStatsYear = year
                Task { await session.loadStats(year: year, model: model) }
            }
        )
        return Menu {
            Picker("Year", selection: selection) {
                ForEach(years, id: \.self) { year in
                    Text(String(year)).tag(year)
                }
            }
            .pickerStyle(.inline)
        } label: {
            Label {
                Text(String(session.selectedStatsYear))
            } icon: {
                Glyph.sort16.systemImage(bold: legibility == .bold)
            }
            .labelStyle(.titleAndIcon)
            .monospacedDigit()
        }
        .disabled(years.count < 2)
        .accessibilityLabel("Year, \(String(session.selectedStatsYear))")
    }
}
