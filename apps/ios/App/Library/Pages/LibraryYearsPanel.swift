import Core
import SwiftUI

/// Your year's side panel open wide: the web's Years sidebar
/// (`StatsSidebar.tsx`, `YearsList`), without its profile block (the
/// Library's menu is the who). Until any year has landed, the placeholder's
/// three ghost rows, as the web's skeleton draws; a year switch keeps the
/// rows (they come with every year) and only moves the pick.
struct LibraryYearsPanel: View {
    @Bindable var session: ProfileSession
    var onPicked: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        let loading = session.anyStats == nil
        let years = (session.anyStats ?? .placeholder).years
        // No dated year yet: no Years heading over an empty list (the web's).
        if !years.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                LibraryPanelHeading(title: "Years")
                ProfileStatsYearsList(
                    years: years,
                    selectedYear: session.selectedStatsYear,
                    currentYear: session.currentYear,
                    folds: true
                ) { year in
                    onPicked()
                    session.pickStatsYear(year, model: model)
                }
                .placeholderState(loading)
            }
            .recordsSnapshotFrame("years-panel")
        }
    }
}
