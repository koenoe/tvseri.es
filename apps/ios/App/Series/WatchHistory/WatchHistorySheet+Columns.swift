import Artwork
import Core
import SwiftUI

/// The seasons laid out: two independent columns at the fold open wide,
/// one column closed and held tall.
extension WatchHistorySheet {
    func editorBody(_ history: SeriesHistory, ground: Color) -> some View {
        let wide = pose == .wide

        return ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: wide ? Spacing.s20 : Spacing.s16) {
                    progressSubheader

                    wholeSeriesCard(history)

                    modeStrip()

                    if showLegend {
                        legendBox(ground: ground)
                            .transition(.opacity)
                    }

                    HistorySeasonColumns(
                        items: history.seasons,
                        id: \.id,
                        wide: wide,
                        leadingWidth: wideLeadingColumnWidth
                    ) { season in
                        seasonCard(season, ground: ground)
                            .id(season.seasonNumber)
                    }

                    if history.neverAskBefore {
                        neverAskNote
                    }
                }
                .padding(.horizontal, horizontalPadding)
                .padding(.top, Spacing.s12)
                .padding(.bottom, Spacing.s48)
            }
            .scrollIndicators(.hidden)
            .scrollDisabled(isPainting)
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentOffset.y + geometry.contentInsets.top > 12
            } action: { _, scrolled in
                if scrolled {
                    closedCardDrag?.onExpand?()
                }
            }
            .onAppear {
                if let initialSeason,
                   initialSeason != history.seasons.first?.seasonNumber {
                    proxy.scrollTo(initialSeason, anchor: .top)
                }
            }
        }
    }
}
