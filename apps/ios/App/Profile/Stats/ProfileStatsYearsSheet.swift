import Core
import SwiftUI

/// Your year's Filter sheet, from the page's Filter item in every pose: how
/// The year in series sorts (the web's `SortSwitch`), then every year (the
/// web's `YearsSheet` + `YearsList`). A year pick reads it and closes the
/// sheet; a sort applies at once and the sheet stays, as a shelf's Sort.
struct ProfileStatsYearsSheet: View {
    let session: ProfileSession
    var asSheet = true
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let years = session.anyStats?.years {
            LibraryFilterSheet(asSheet: asSheet, onClose: onClose) {
                LibraryFilterSection(title: "Sort series") {
                    ForEach(ProfileStatsShowsGanttSection.SortMode.allCases, id: \.self) { mode in
                        let selected = (mode == .hours) == session.statsShowsByHours
                        LibraryFilterRow(title: mode.rawValue, glyph: selected ? .check16 : nil, selected: selected) {
                            session.statsShowsByHours = mode == .hours
                        }
                    }
                }

                LibraryFilterSection(title: "Years") {
                    ProfileStatsYearsList(years: years, selectedYear: session.selectedStatsYear, currentYear: session.currentYear) { year in
                        onClose()
                        session.pickStatsYear(year, model: model)
                    }
                }
            }
        }
    }
}
