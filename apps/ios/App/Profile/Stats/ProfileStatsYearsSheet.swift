import Core
import SwiftUI

/// Your year's Filter sheet, from the page's Filter item in every pose (the
/// one sheet kind every Library page opens, ACTION-AUDIT LB46 and LB52): how
/// The year in series sorts (the web's `SortSwitch`), then every year (the
/// web's `YearsSheet` + `YearsList`). A year pick reads it and closes the
/// sheet; a sort applies at once and the sheet stays, as a shelf's Sort.
struct ProfileStatsYearsSheet: View {
    let years: [ProfileStats.YearSummary]
    let selectedYear: Int
    let currentYear: Int
    var asSheet = true
    var byHours = false
    var onSort: (Bool) -> Void = { _ in }
    var onPickYear: (Int) -> Void
    var onClose: () -> Void

    var body: some View {
        LibraryFilterSheet(asSheet: asSheet, onClose: onClose) {
            LibraryFilterSection(title: "Sort series") {
                ForEach(ProfileStatsShowsGanttSection.SortMode.allCases, id: \.self) { mode in
                    let selected = (mode == .hours) == byHours
                    LibraryFilterRow(title: mode.rawValue, glyph: selected ? .check16 : nil, selected: selected) {
                        onSort(mode == .hours)
                    }
                }
            }

            LibraryFilterSection(title: "Years") {
                ProfileStatsYearsList(years: years, selectedYear: selectedYear, currentYear: currentYear, onPick: onPickYear)
            }
        }
    }
}
