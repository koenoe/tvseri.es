import Artwork
import Core
import SwiftUI

/// The skeleton drawn at once while the history loads: the real chrome,
/// ghosted, never a spinner.
extension WatchHistorySheet {
    var loadingBody: some View {
        let wide = pose == .wide
        // Unknown seasons (an uncached series): one card of a typical size,
        // its name ghosted with the rest.
        let seasons: [Series.SeasonOption?] = resolvedSeries.seasons.isEmpty ? [nil] : resolvedSeries.seasons.map(Optional.some)

        return ScrollView {
            VStack(alignment: .leading, spacing: wide ? Spacing.s20 : Spacing.s16) {
                progressSubheader

                wholeSeriesGhost

                modeStrip(disabled: true)

                if wide {
                    let left = seasons.enumerated().filter { $0.offset.isMultiple(of: 2) }.map(\.element)
                    let right = seasons.enumerated().filter { !$0.offset.isMultiple(of: 2) }.map(\.element)
                    HStack(alignment: .top, spacing: Spacing.foldGap) {
                        VStack(alignment: .leading, spacing: Spacing.s24) {
                            ForEach(Array(left.enumerated()), id: \.offset) { _, season in
                                seasonCardGhost(season)
                            }
                        }
                        .frame(width: wideLeadingColumnWidth, alignment: .top)

                        VStack(alignment: .leading, spacing: Spacing.s24) {
                            ForEach(Array(right.enumerated()), id: \.offset) { _, season in
                                seasonCardGhost(season)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .top)
                    }
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        ForEach(Array(seasons.enumerated()), id: \.offset) { _, season in
                            seasonCardGhost(season)
                        }
                    }
                }
            }
            .padding(.horizontal, horizontalPadding)
            .padding(.top, Spacing.s12)
            .padding(.bottom, Spacing.s48)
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

    /// The whole-series bar's title, a ghost until an uncached series answers.
    @ViewBuilder var seriesTitle: some View {
        if resolvedSeries.title.isEmpty {
            GhostLine(.bodySm, weight: .semibold, width: .points(120))
                .ghostPulse()
        } else {
            Text(resolvedSeries.title)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
        }
    }

    /// The whole-series bar's box: the title (ghosted until the series
    /// answers: a placeholder's words never show) and the count, stacked
    /// closed as the real bar, then its two buttons.
    private var wholeSeriesGhost: some View {
        let words = pose == .closed
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
            : AnyLayout(HStackLayout(spacing: Spacing.s8))
        return HStack(spacing: Spacing.s8) {
            words {
                seriesTitle
                GhostLine(.meta, width: .points(90))
            }
            .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
            Ghost(shape: Circle()).frame(width: 32, height: 32)
            Ghost(shape: Capsule()).frame(width: pose == .closed ? 80 : 126, height: 32)
        }
        .frame(minHeight: 44)
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.vertical, Spacing.s8)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
        .ghostPulse()
    }

    /// A season card's box: its name (ghosted for an unknown season), the
    /// count, the two buttons and a chip per episode the season has.
    private func seasonCardGhost(_ season: Series.SeasonOption?) -> some View {
        let chipColumns = Array(
            repeating: GridItem(.flexible(), spacing: pose == .closed ? Spacing.s6 : Spacing.s8),
            count: 5
        )
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                if let season {
                    Text(season.name)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                } else {
                    GhostLine(.bodySm, weight: .semibold, width: .points(64))
                }
                GhostLine(.meta, width: .points(40))
                Spacer(minLength: Spacing.s4)
                Ghost(shape: Circle()).frame(width: 32, height: 32)
                Ghost(shape: Capsule()).frame(width: pose == .closed ? 76 : 112, height: 32)
            }
            .frame(minHeight: 44)

            LazyVGrid(columns: chipColumns, spacing: pose == .closed ? Spacing.s6 : Spacing.s8) {
                ForEach(0..<Series.SeasonOption.ghostChips(season), id: \.self) { _ in
                    Ghost(shape: RoundedRectangle(cornerRadius: 9))
                        .frame(height: 30)
                }
            }
            .padding(.vertical, Spacing.s6)
        }
        .padding(.top, Spacing.s8)
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.bottom, Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
