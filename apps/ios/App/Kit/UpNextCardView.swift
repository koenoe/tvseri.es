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
    var onOpenHistory: (HomeMe.ContinueItem) -> Void = { _ in }

    @Environment(\.kitWide) private var kitWide

    private static let cardGlassSpace = "tvseries.upNext.cardGlass"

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

        GeometryReader { cardProxy in
            let cardSize = cardProxy.size

            ZStack(alignment: .top) {
                NavigationLink(value: route) {
                    ZStack(alignment: .bottomLeading) {
                        backdrop(size: cardSize)

                        VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                            TitleArt(
                                logo: item.logo,
                                title: item.title,
                                variant: .hero,
                                box: CGSize(width: kitWide ? 280 : 200, height: kitWide ? 84 : 64),
                                lines: 2
                            )

                            ownerFactsRow

                            progressBarCard(toWatch: toWatch, progress: watchedRatio, cardSize: cardSize)
                        }
                        .padding(kitWide ? Spacing.s24 + Spacing.s4 : Spacing.s16)
                    }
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
                        onOpenRemote: { onOpenRemote(item, .zero) },
                        onOpenHistory: { onOpenHistory(item) }
                    ),
                    in: shape
                )

                HStack(alignment: .center, spacing: Spacing.s8) {
                    topLeftPill(cardSize: cardSize)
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

    private var ownerFactsRow: some View {
        let quiet = !item.isLatest && !item.seasonFinale
        return FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s4) {
            if quiet, !item.airDate.isEmpty, let monthYear = WatchDateCalendar.formatMonthYear(item.airDate) {
                MetaItem(text: "Aired \(monthYear)", glyph: .calendar13)
            }
            if item.runtime > 0 {
                MetaItem(text: DurationFormat.minutes(item.runtime), glyph: .clock13)
            }
            if item.isLatest && kitWide {
                MetaItem(text: "Latest episode", glyph: .trending13, color: .white)
            }
            if item.seasonFinale && kitWide {
                MetaItem(text: "Season finale", glyph: .star13, color: .cyan)
            }
            if let next = item.nextToAir,
               next.season == item.season,
               let days = RelativeDate.daysTo(airDate: next.airDate, now: .now),
               days > 0,
               let formatted = WatchDateCalendar.formatAirWeekdayDate(next.airDate) {
                MetaItem(text: "Next \(formatted)", glyph: .calendar13)
            } else if item.nextToAir == nil, item.nextSeasonTba {
                MetaItem(text: "Next season TBA", glyph: .calendar13)
            }
            if quiet, item.toWatch > 1 {
                let leftText: String = if let mins = item.timeLeftMinutes, mins > 0 {
                    "\(item.toWatch) left · \(DurationFormat.minutes(mins))"
                } else {
                    "\(item.toWatch) left"
                }
                MetaItem(text: leftText, glyph: .season13)
            }
        }
    }

    @ViewBuilder
    private func topLeftPill(cardSize: CGSize) -> some View {
        if let allOut = item.allOutOn, RelativeDate.daysTo(airDate: allOut, now: .now) == 0 {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .binge13, size: 12)
                    .foregroundStyle(Color.cyan)
                Text("All \(item.totalCount) out today")
                    .kitFont(.caption, weight: .semibold)
                    .foregroundStyle(Color.cyan)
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
        } else if let lastMs = item.lastWatchedAt, let lastCode = item.lastWatchedCode, !lastCode.isEmpty {
            let when = RelativeDate.when(Date(timeIntervalSince1970: lastMs / 1000), now: .now, capital: false)
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .history13, size: 13, textStyle: .caption)
                    .foregroundStyle(.white.opacity(0.8))
                Text("Last watched \(lastCode) \(when)")
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.85))
                    .lineLimit(1)
            }
            .padding(.leading, 10)
            .padding(.trailing, 12)
            .frame(height: kitWide ? 32 : 28)
            .background {
                frostedGlass(shape: Capsule(), tintOpacity: 0.06, cardSize: cardSize)
            }
        }
    }

    private func backdrop(size: CGSize) -> some View {
        ZStack {
            if !item.backdrop.isEmpty {
                Picture(item.backdrop, .hero, slot: .card)
            } else if !item.poster.isEmpty {
                Picture(item.poster, .hero, slot: .card)
            } else {
                Color(ink: item.backdropColor)
            }
        }
        .frame(width: size.width, height: size.height)
        .clipped()
        .overlay {
            if kitWide {
                ZStack {
                    LinearGradient(
                        stops: [
                            .init(color: Color.ink.opacity(0.7), location: 0),
                            .init(color: Color.ink.opacity(0.28), location: 0.5),
                            .init(color: .clear, location: 1),
                        ],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                    RadialGradient(
                        stops: [
                            .init(color: .clear, location: 0),
                            .init(color: Color.ink.opacity(0.7), location: 1),
                        ],
                        center: .center,
                        startRadius: 80,
                        endRadius: max(size.width, size.height) * 0.65
                    )
                }
            } else {
                LinearGradient(
                    stops: [
                        .init(color: Color.ink, location: 0),
                        .init(color: Color.ink.opacity(0.5), location: 0.45),
                        .init(color: .clear, location: 1),
                    ],
                    startPoint: .bottom,
                    endPoint: .top
                )
            }
        }
    }

    private func ambientBackdrop(size: CGSize) -> some View {
        let sourceURL = !item.backdrop.isEmpty ? item.backdrop : item.poster
        return ZStack {
            if !sourceURL.isEmpty {
                Picture(sourceURL, .ambient)
            } else {
                Color(ink: item.backdropColor)
            }
        }
        .frame(width: size.width, height: size.height)
        .clipped()
        .overlay(Color.ink.opacity(0.25))
    }

    private func frostedGlass<S: InsettableShape>(
        shape: S,
        tintOpacity: Double,
        cardSize: CGSize
    ) -> some View {
        GeometryReader { proxy in
            let local = proxy.frame(in: .named(Self.cardGlassSpace))
            ambientBackdrop(size: cardSize)
                .offset(x: -local.minX, y: -local.minY)
        }
        .overlay(shape.fill(.white.opacity(tintOpacity)))
        .overlay {
            shape.fill(
                LinearGradient(
                    stops: [
                        .init(color: .white.opacity(0.06), location: 0),
                        .init(color: .clear, location: 0.35),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
        }
        .clipShape(shape)
        .overlay {
            shape.strokeBorder(
                LinearGradient(
                    stops: [
                        .init(color: .white.opacity(0.16), location: 0),
                        .init(color: .white.opacity(0.06), location: 0.5),
                        .init(color: .white.opacity(0.04), location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                ),
                lineWidth: 0.75
            )
        }
        .shadow(color: .black.opacity(0.22), radius: 10, y: 6)
        .allowsHitTesting(false)
    }

    private func progressBarCard(toWatch: Int, progress: Double, cardSize: CGSize) -> some View {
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
        .padding(kitWide ? Spacing.s20 : 14)
        .background {
            frostedGlass(shape: barShape, tintOpacity: 0.03, cardSize: cardSize)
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
