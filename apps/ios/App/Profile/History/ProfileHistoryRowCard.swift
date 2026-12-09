import Artwork
import Core
import SwiftUI

/// Web `DiaryRow` + `DiaryEpisodes`: `#20272a` backdrop-tinted card (`r-12`/`r-14`,
/// hairline `white/10` rim) with saturated poster glow + horizontal dark veil,
/// responsive header (`40×60` `< md`, `56×84` `>= md`), compact vs bordered source tag,
/// tabular runtime, action circle (`⋯` / `+`), and always-open multi-episode runs
/// (first 3 lines shown immediately, compact `DashedFoldPill` when > 3).
struct ProfileHistoryRowCard: View {
    let row: ProfileHistory.Row
    let isOwner: Bool
    let onWatchlist: Bool
    let isWatchlistBusy: Bool
    var onToggleWatchlist: () -> Void
    var onOpenRemote: (CGRect) -> Void

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @State private var expandedRun = false

    private static let surfaceColor = Color(.sRGB, red: 32 / 255, green: 39 / 255, blue: 42 / 255)
    private static let veilGround = Color(.sRGB, red: 28 / 255, green: 34 / 255, blue: 35 / 255)

    var body: some View {
        let radius: CGFloat = kitWide ? 14 : 12
        let shape = RoundedRectangle(cornerRadius: radius)

        VStack(alignment: .leading, spacing: 0) {
            headerView

            if row.episodes.count > 1 {
                episodesRunView
            }
        }
        .background { backdropGlowLayer }
        .clipShape(shape)
        .overlay {
            shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                .allowsHitTesting(false)
        }
    }

    private var backdropGlowLayer: some View {
        ZStack {
            Self.surfaceColor

            GeometryReader { proxy in
                Picture(row.poster, .poster, radius: 0, title: row.title)
                    .aspectRatio(contentMode: .fill)
                    .frame(width: proxy.size.width, height: proxy.size.height)
                    .saturation(1.3)
                    .blur(radius: 26)
                    .opacity(0.45)
                    .clipped()
            }
            .allowsHitTesting(false)

            LinearGradient(
                stops: [
                    .init(color: Self.veilGround.opacity(0.35), location: 0),
                    .init(color: Self.veilGround.opacity(0.65), location: 0.45),
                    .init(color: Self.veilGround.opacity(0.82), location: 1),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )
            .allowsHitTesting(false)
        }
    }

    @ViewBuilder
    private var headerView: some View {
        let singleEpisode = row.episodes.count == 1 ? row.episodes.first : nil
        let route = SeriesRoute(
            id: row.seriesId,
            source: "profile-history",
            color: row.backdropColor,
            season: singleEpisode?.season ?? row.season,
            episode: singleEpisode?.episode,
            hasAired: true
        )
        let posterW: CGFloat = kitWide ? 56 : 40
        let posterH: CGFloat = kitWide ? 84 : 60
        let posterRadius: CGFloat = kitWide ? 10 : 8

        Group {
            if pose == .closed {
                closedHeaderView(
                    route: route,
                    posterW: posterW,
                    posterH: posterH,
                    posterRadius: posterRadius
                )
            } else {
                standardHeaderView(
                    route: route,
                    posterW: posterW,
                    posterH: posterH,
                    posterRadius: posterRadius
                )
            }
        }
        .padding(.leading, kitWide ? 14 : Spacing.s12)
        .padding(.trailing, kitWide ? Spacing.s16 : Spacing.s12)
        .padding(.vertical, kitWide ? 14 : Spacing.s12)
    }

    private func closedHeaderView(
        route: SeriesRoute,
        posterW: CGFloat,
        posterH: CGFloat,
        posterRadius: CGFloat
    ) -> some View {
        HStack(alignment: .top, spacing: Spacing.s12) {
            NavigationLink(value: route) {
                posterArt(radius: posterRadius, width: posterW, height: posterH)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            VStack(alignment: .leading, spacing: Spacing.s6) {
                HStack(alignment: .top, spacing: Spacing.s8) {
                    NavigationLink(value: route) {
                        HStack(spacing: Spacing.s8) {
                            Text(row.title)
                                .font(
                                    Font.custom(KitFont.Face.inter.name, size: 16, relativeTo: .headline)
                                        .weight(.semibold)
                                )
                                .foregroundStyle(.white)
                                .lineLimit(2)
                                .multilineTextAlignment(.leading)

                            if !isOwner && row.isNewToYou {
                                NewToYouTag(variant: .inline, compact: true)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(.rect)
                    }
                    .buttonStyle(TileButton())

                    actionControl
                }

                HStack(spacing: Spacing.s6) {
                    BadgePill(text: row.range, variant: .code(minWidth: 54, height: 22))
                        .fixedSize(horizontal: true, vertical: false)

                    if let epTitle = row.episodeTitle, !epTitle.isEmpty {
                        Text(epTitle)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.85))
                            .lineLimit(1)
                    } else if let countText = row.countText, !countText.isEmpty {
                        Text(countText.replacingOccurrences(of: " episodes", with: " ep."))
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.85))
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }

                    Spacer(minLength: Spacing.s4)

                    if let source = visibleSource(row.source) {
                        sourceView(source)
                    }

                    Text(row.runtimeText)
                        .font(
                            Font.custom(KitFont.Face.inter.name, size: 14, relativeTo: .headline)
                                .weight(.semibold)
                        )
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func standardHeaderView(
        route: SeriesRoute,
        posterW: CGFloat,
        posterH: CGFloat,
        posterRadius: CGFloat
    ) -> some View {
        HStack(alignment: .center, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
            NavigationLink(value: route) {
                HStack(alignment: .center, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                    posterArt(radius: posterRadius, width: posterW, height: posterH)

                    VStack(alignment: .leading, spacing: kitWide ? Spacing.s8 : Spacing.s4) {
                        HStack(spacing: 10) {
                            Text(row.title)
                                .font(
                                    Font.custom(KitFont.Face.inter.name, size: kitWide ? 20 : 16, relativeTo: .headline)
                                        .weight(.semibold)
                                )
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            if !isOwner && row.isNewToYou {
                                NewToYouTag(variant: .inline, compact: false)
                            }
                        }

                        HStack(spacing: Spacing.s8) {
                            BadgePill(text: row.range, variant: .code(minWidth: 54, height: 22))

                            if let epTitle = row.episodeTitle, !epTitle.isEmpty {
                                Text(epTitle)
                                    .kitFont(kitWide ? .bodySm : .meta)
                                    .foregroundStyle(.white.opacity(0.85))
                                    .lineLimit(1)
                            } else if let countText = row.countText, !countText.isEmpty {
                                Text(countText)
                                    .kitFont(kitWide ? .bodySm : .meta)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.85))
                                    .lineLimit(1)
                            }

                            if kitWide && row.bulk {
                                bulkBadge
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            HStack(spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                if let source = visibleSource(row.source) {
                    sourceView(source)
                }

                Text(row.runtimeText)
                    .font(
                        Font.custom(KitFont.Face.inter.name, size: kitWide ? 22 : 15, relativeTo: .headline)
                            .weight(.semibold)
                    )
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }

            actionControl
        }
    }

    private func posterArt(radius: CGFloat, width: CGFloat, height: CGFloat) -> some View {
        Picture(row.poster, .poster, radius: radius, title: row.title)
            .frame(width: width, height: height)
            .shadow(color: .black.opacity(0.35), radius: 12, y: 4)
            .overlay {
                RoundedRectangle(cornerRadius: radius)
                    .strokeBorder(.white.opacity(0.1), lineWidth: 1)
            }
    }

    @ViewBuilder
    private var actionControl: some View {
        if isOwner {
            MoreCircleButton(diameter: 32, accessibilityLabel: "More actions for \(row.title)") { frame in
                onOpenRemote(frame)
            }
        } else {
            CircleActionButton(
                glyph: .plus16,
                activeGlyph: .check16,
                isActive: onWatchlist,
                size: 32,
                darkGlassFill: true,
                isDisabled: isWatchlistBusy,
                accessibilityLabel: onWatchlist
                    ? "Remove \(row.title) from watchlist"
                    : "Add \(row.title) to watchlist"
            ) {
                onToggleWatchlist()
            }
        }
    }

    private var bulkBadge: some View {
        HStack(spacing: 5) {
            GlyphIcon(glyph: .info14, size: 12)
                .accessibilityHidden(true)
            Text("Marked together")
                .font(Font.custom(KitFont.Face.inter.name, size: 11, relativeTo: .caption2).weight(.semibold))
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
        .foregroundStyle(.white.opacity(0.8))
        .padding(.horizontal, Spacing.s8)
        .frame(height: 22)
        .background(.white.opacity(0.08), in: .rect(cornerRadius: 6))
    }

    @ViewBuilder
    private func sourceView(_ source: WatchRecord.Source) -> some View {
        if kitWide {
            HStack(spacing: Spacing.s6) {
                if let logo = source.logo, !logo.isEmpty {
                    LogoMark(url: logo, slot: .icon) {
                        Color.white.opacity(0.1)
                    }
                    .frame(width: 14, height: 14)
                    .clipShape(.circle)
                } else {
                    GlyphIcon(glyph: .eye13, size: 12)
                        .foregroundStyle(.white.opacity(0.6))
                }

                Text(source.label)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .padding(.leading, Spacing.s6)
            .padding(.trailing, 10)
            .frame(height: 24)
            .overlay {
                Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 1)
            }
        } else if let logo = source.logo, !logo.isEmpty {
            LogoMark(url: logo, slot: .icon) {
                Color.white.opacity(0.1)
            }
            .frame(width: 16, height: 16)
            .clipShape(.circle)
            .accessibilityLabel(source.label)
        } else {
            GlyphIcon(glyph: .eye13, size: 13)
                .foregroundStyle(.white.opacity(0.65))
                .accessibilityLabel(source.label)
        }
    }

    private var episodesRunView: some View {
        let shown = expandedRun ? row.episodes : Array(row.episodes.prefix(3))
        let indentLeading: CGFloat = kitWide ? 90 : 64
        let trailingPad: CGFloat = kitWide ? Spacing.s16 : Spacing.s12

        return VStack(alignment: .leading, spacing: 0) {
            ForEach(shown) { episode in
                let epRoute = SeriesRoute(
                    id: row.seriesId,
                    source: "profile-history-episode",
                    color: row.backdropColor,
                    season: episode.season,
                    episode: episode.episode,
                    hasAired: true
                )
                NavigationLink(value: epRoute) {
                    HStack(spacing: Spacing.s8) {
                        BadgePill(text: episode.code, variant: .code(minWidth: 54, height: 22))

                        if let title = episode.title, !title.isEmpty {
                            Text(title)
                                .kitFont(kitWide ? .bodySm : .meta)
                                .foregroundStyle(.white.opacity(0.85))
                                .lineLimit(1)
                        }

                        Spacer(minLength: 0)

                        if let lineSource = visibleSource(episode.source),
                           let logo = lineSource.logo, !logo.isEmpty {
                            LogoMark(url: logo, slot: .icon) {
                                Color.clear
                            }
                            .frame(width: 14, height: 14)
                            .clipShape(.circle)
                        }

                        Text(episode.runtimeText)
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    .frame(height: 36)
                    .overlay(alignment: .top) {
                        Rectangle()
                            .fill(.white.opacity(0.08))
                            .frame(height: 1)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(epRoute)
            }

            if row.episodes.count > 3 {
                DashedFoldPill(
                    totalCount: row.episodes.count,
                    expanded: $expandedRun,
                    compact: true
                )
                .padding(.top, 10)
                .padding(.bottom, kitWide ? Spacing.s4 : Spacing.s6)
            }
        }
        .padding(.leading, indentLeading)
        .padding(.trailing, trailingPad)
        .padding(.bottom, kitWide ? Spacing.s8 : Spacing.s6)
    }

    private func visibleSource(_ source: WatchRecord.Source?) -> WatchRecord.Source? {
        guard let source else { return nil }
        let lower = (source.name + " " + source.label).lowercased()
        if lower.contains("csv") || lower.contains("import") {
            return nil
        }
        return source
    }
}
