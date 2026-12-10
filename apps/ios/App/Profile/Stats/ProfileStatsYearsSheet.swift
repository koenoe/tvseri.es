import Core
import SwiftUI

/// Web `YearsSheet` + `YearsList`: every year in the sheet, the same list
/// as the Library's Years panel (`ProfileStatsYearsList`), unfolded.
struct ProfileStatsYearsSheet: View {
    let years: [ProfileStats.YearSummary]
    let selectedYear: Int
    let currentYear: Int
    var asSheet = true
    var onPickYear: (Int) -> Void
    var onClose: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag
    @State private var detent: PresentationDetent = .medium

    var body: some View {
        if asSheet {
            NavigationStack {
                yearsScroll
                    .background {
                        Color(.ground)
                            .opacity(detent == .large ? 1 : 0)
                            .ignoresSafeArea()
                            .animation(.easeInOut(duration: 0.24), value: detent == .large)
                    }
                    .containerBackground(.clear, for: .navigation)
                    .navigationTitle("Years")
                    .navigationBarTitleDisplayMode(.inline)
                    .sheetChrome()
                    .toolbar {
                        SheetClose(action: onClose)
                    }
            }
            .presentationDetents([.medium, .large], selection: $detent)
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        } else {
            yearsScroll
        }
    }

    private var yearsScroll: some View {
        ScrollView {
            ProfileStatsYearsList(years: years, selectedYear: selectedYear, currentYear: currentYear, onPick: onPickYear)
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s12)
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: Bool.self) { geometry in
            geometry.contentOffset.y + geometry.contentInsets.top > 12
        } action: { _, scrolled in
            if scrolled {
                closedCardDrag?.onExpand?()
            }
        }
    }
}
