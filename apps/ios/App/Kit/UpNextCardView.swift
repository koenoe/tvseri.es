import Artwork
import Core
import SwiftUI

/// Full-bleed Up Next hero card (`UpNextCard.tsx` + `UpNextBar.tsx` + `BAR_GLASS`):
/// shared by Home's Continue Watching section and Profile Overview's Up Next lane.
struct UpNextCardView: View {
    let item: HomeMe.ContinueItem
    var source = "continue-watching"
    var stretchToRow = false
    var onOpenRemote: (HomeMe.ContinueItem, CGRect) -> Void = { _, _ in }
    var onOpenRemoteFromMenu: ((HomeMe.ContinueItem) -> Void)? = nil
    var onOpenHistory: (HomeMe.ContinueItem) -> Void = { _ in }

    @Environment(\.kitWide) private var kitWide
    /// The app's UTC day: "All 8 out today", "last watched yesterday".
    @Environment(\.today) private var today

    private static let cardGlassSpace = "tvseries.upNext.cardGlass"
    private static let barGlassSpace = "tvseries.upNext.barGlass"

    var body: some View {
        let route = SeriesRoute(
            id: item.seriesId,
            source: source,
            color: item.backdropColor,
            season: item.season,
            episode: item.episode
        )
        let shape = RoundedRectangle(cornerRadius: 12)
        let toWatch = item.toWatch
        let watchedRatio = item.totalCount > 0 ? min(1, Double(item.seasonDone) / Double(item.totalCount)) : 0
        let cardHeight: CGFloat = kitWide ? 420 : 360
        let art = CardArt(backdrop: item.backdrop, poster: item.poster, color: item.backdropColor)

        GeometryReader { cardProxy in
            let cardSize = cardProxy.size

            ZStack(alignment: .top) {
                NavigationLink(value: route) {
                    ZStack(alignment: .bottomLeading) {
                        CardBackdrop(art: art, size: cardSize)

                        VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                            TitleArt(
                                logo: item.logo,
                                title: item.title,
                                variant: .hero,
                                box: CGSize(width: kitWide ? 280 : 200, height: kitWide ? 84 : 64),
                                lines: 2
                            )

                            ownerFactsRow

                            progressBarCard(toWatch: toWatch, progress: watchedRatio, art: art, cardSize: cardSize)
                        }
                        .padding(kitWide ? Spacing.s24 + Spacing.s4 : Spacing.s16)
                    }
                    .coordinateSpace(.named(Self.barGlassSpace))
                    .frame(width: cardSize.width, height: cardSize.height)
                    .background(Color(.groundDeep))
                    .clipShape(shape)
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                    }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)
                .seriesContextMenu(
                    for: route.id,
                    context: .continueWatching(
                        title: item.title,
                        nextCode: item.code,
                        nextTitle: item.episodeTitle,
                        onOpenRemote: {
                            if let onOpenRemoteFromMenu {
                                onOpenRemoteFromMenu(item)
                            } else {
                                onOpenRemote(item, .zero)
                            }
                        },
                        onOpenHistory: { onOpenHistory(item) }
                    ),
                    in: shape
                )

                HStack(alignment: .center, spacing: Spacing.s8) {
                    topLeftPill(art: art, cardSize: cardSize)
                    Spacer(minLength: 0)
                    MoreCircleButton(accessibilityLabel: "More actions for \(item.title)") { frame in
                        onOpenRemote(item, frame)
                    }
                }
                .padding(.horizontal, kitWide ? Spacing.s16 : Spacing.s12)
                .padding(.top, kitWide ? Spacing.s16 : Spacing.s12)
            }
            .coordinateSpace(.named(Self.cardGlassSpace))
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: cardHeight, idealHeight: cardHeight, maxHeight: stretchToRow ? .infinity : cardHeight)
        .background {
            shape
                .fill(Color(.groundDeep))
                .shadow(color: .black.opacity(0.18), radius: 14, y: 6)
        }
    }

    /// The server's facts line; the highlighted fact reads white.
    private var ownerFactsRow: some View {
        FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s4) {
            ForEach(item.facts(wide: kitWide), id: \.kind) { fact in
                if fact.highlight {
                    MetaItem(text: fact.text, glyph: fact.icon.glyph, color: .white)
                } else {
                    MetaItem(text: fact.text, glyph: fact.icon.glyph)
                }
            }
        }
    }

    @ViewBuilder
    private func topLeftPill(art: CardArt, cardSize: CGSize) -> some View {
        if let allOut = item.allOutOn, RelativeDate.daysTo(airDate: allOut, now: today) == 0 {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .binge13, size: 12)
                    .foregroundStyle(.ghostless(.cyan))
                Text("All \(item.totalCount) out today")
                    .kitFont(.caption, weight: .semibold)
                    .foregroundStyle(.ghostless(.cyan))
                    .lineLimit(1)
            }
            .padding(.leading, 10)
            .padding(.trailing, 12)
            .frame(height: kitWide ? 32 : 28)
            .background {
                Capsule()
                    .fill(Color.cyan.opacity(0.16))
                    .overlay { Capsule().strokeBorder(Color.cyan.opacity(0.32), lineWidth: 0.75) }
            }
        } else if let line = item.lastWatchedLine(now: today) {
            // The server's words, as the web's card: "S02E03 · BBC iPlayer,
            // last night", "Last watched S02E03 yesterday".
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .history13, size: 13, textStyle: .caption)
                    .foregroundStyle(.white.opacity(0.8))
                Text(line)
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
            }
            .padding(.leading, 10)
            .padding(.trailing, 12)
            .frame(height: kitWide ? 32 : 28)
            .background {
                WebBackdropGlass(
                    shape: Capsule(),
                    tintOpacity: WebGlass.pillTintOpacity,
                    art: art,
                    cardSize: cardSize,
                    coordinateSpace: Self.cardGlassSpace
                )
            }
        }
    }

    private func progressBarCard(toWatch: Int, progress: Double, art: CardArt, cardSize: CGSize) -> some View {
        let barShape = RoundedRectangle(cornerRadius: 12)
        let episodeDisplayTitle = item.episodeTitle.isEmpty ? item.title : item.episodeTitle
        let airedShare = min(1, max(0, item.airedPercent / 100))
        let airing = item.airedPercent < 100
        let countLabel = item.seasonDone > item.watchedCount
            ? "\(item.seasonDone) of \(item.totalCount) done"
            : "\(item.watchedCount) of \(item.totalCount) watched"

        return VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: Spacing.s12 - Spacing.s2) {
                BadgePill(text: item.code, variant: .code())
                Text(episodeDisplayTitle)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Spacer(minLength: 0)
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s16) {
                    progressTrack(airing: airing, airedShare: airedShare, progress: progress)
                        .frame(minWidth: 72)

                    countRow(countLabel: countLabel, toWatch: toWatch)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    progressTrack(airing: airing, airedShare: airedShare, progress: progress)
                    countRow(countLabel: countLabel, toWatch: toWatch)
                }
            }
        }
        .padding(kitWide ? Spacing.s24 : 14)
        .background {
            WebBackdropGlass(
                shape: barShape,
                tintOpacity: WebGlass.barTintOpacity,
                art: art,
                cardSize: cardSize,
                coordinateSpace: Self.barGlassSpace
            )
        }
    }

    private func progressTrack(airing: Bool, airedShare: Double, progress: Double) -> some View {
        GeometryReader { proxy in
            let w = proxy.size.width
            ZStack(alignment: .leading) {
                Capsule()
                    .fill(.white.opacity(0.12))
                    .frame(height: 4)
                if airing {
                    Capsule()
                        .fill(.white.opacity(0.3))
                        .frame(width: w * airedShare, height: 4)
                }
                Capsule()
                    .fill(.white)
                    .frame(width: w * progress, height: 4)
                if airing {
                    RoundedRectangle(cornerRadius: 1)
                        .fill(.white.opacity(0.7))
                        .frame(width: 2, height: 10)
                        .offset(x: max(0, w * airedShare - 1))
                }
            }
            .frame(maxHeight: .infinity)
        }
        .frame(height: 10)
    }

    private func countRow(countLabel: String, toWatch: Int) -> some View {
        HStack(spacing: 0) {
            Text(countLabel)
                .kitFont(.meta, weight: .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.85))
            if toWatch > 0 {
                Text(" · \(toWatch) to watch")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }
}
