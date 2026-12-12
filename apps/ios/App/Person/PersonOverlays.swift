import Core
import SwiftUI

/// A person page's overlays in the pose's form (DESIGN.md, Sheets: the
/// series' synopsis presentation): closed the bottom card, held tall the
/// sheet, open wide the inspector right of the fold. The biography is the
/// synopsis' sheet with its own words; the awards read when opened.
@MainActor
struct PersonOverlays {
    let page: PersonPage
    let filter: Binding<PersonPage.Filter.ID>
    let onClose: () -> Void

    private func title(_ sheet: PersonSheet) -> String {
        switch sheet {
        case .biography: String(localized: .personBiography)
        case .awards: String(localized: .personAwards)
        case .seriesFilter: "Filter"
        }
    }

    // MARK: - Held tall

    @ViewBuilder
    func sheet(_ sheet: PersonSheet) -> some View {
        switch sheet {
        case .biography:
            SynopsisSheet(text: page.biography, title: title(sheet), onClose: onClose)
        case .awards:
            NavigationStack {
                PersonAwardsBody(personID: page.id, inset: Spacing.s24)
                    .navigationTitle(Text(verbatim: title(sheet)))
                    .toolbarTitleDisplayMode(.inline)
                    .sheetChrome()
                    .toolbar {
                        SheetClose(action: onClose)
                    }
            }
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        case .seriesFilter:
            PersonSeriesFilterSheet(filters: page.series.filters, filter: filter, onClose: onClose)
        }
    }

    // MARK: - Closed

    func cardHeader(_ sheet: PersonSheet) -> some View {
        OverlayHeader(title: title(sheet), sideSheet: sheet == .awards, onClose: onClose)
    }

    @ViewBuilder
    func cardBody(_ sheet: PersonSheet, maxContentHeight: CGFloat) -> some View {
        switch sheet {
        case .biography:
            let paragraphs = SynopsisParagraphs(text: page.biography)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Spacing.s20)
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s24 + Spacing.s4)
                .fixedSize(horizontal: false, vertical: true)
            CappedScroll(maxHeight: maxContentHeight) {
                ClosedCardDragSurface {
                    paragraphs
                }
            }
        case .awards:
            PersonAwardsBody(personID: page.id)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .seriesFilter:
            PersonSeriesFilterSheet(filters: page.series.filters, filter: filter, asSheet: false, onClose: onClose)
        }
    }

    // MARK: - Open wide

    func panels(_ panel: PersonSheet?) -> some View {
        InspectorOverlay(item: panel, title: title, subtitle: { _ in page.name }, sideSheet: { $0 == .awards }, onClose: onClose) { panel in
            switch panel {
            case .biography:
                SynopsisPanelBody(text: page.biography)
            case .awards:
                PersonAwardsBody(personID: page.id, inset: Spacing.s24 + Spacing.s4)
            case .seriesFilter:
                // A sheet open wide, never this pane.
                EmptyView()
            }
        }
    }
}
