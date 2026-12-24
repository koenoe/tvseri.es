import Artwork
import Core
import SwiftUI

/// Web `DiaryRow` + `DiaryEpisodes`: `#20272a` backdrop-tinted card (`r-12`/`r-14`,
/// hairline `white/10` rim) with saturated poster glow + horizontal dark veil,
/// tabular runtime, action circle (`⋯` / `+`), and always-open multi-episode runs
/// (first 3 lines shown immediately, compact `FoldPill` when > 3).
///
/// Its grid is the web's at the pane's width (`paneWidth`), not the
/// window's: from 768 the desktop row (56×84 poster, the title over the code
/// line, the bordered source tag and a 22 pt runtime in their own columns);
/// below it the phone's two lines (the title with the source's logo and a
/// 15 pt runtime at its end, the code line under them at the full width).
/// Open wide the Library's page is ~520 pt beside its sidebar, where the
/// desktop row's columns left the title three letters (10 Dec).
struct ProfileHistoryRowCard: View {
    let row: ProfileHistory.Row
    let isOwner: Bool
    let onWatchlist: Bool
    let isWatchlistBusy: Bool
    /// The web's md row (`ProfileHistoryView.desktopRows`).
    let desktop: Bool
    var onToggleWatchlist: () -> Void
    var onOpenRemote: (CGRect) -> Void

    @State private var expandedRun = false

    private static let surfaceColor = Color(.sRGB, red: 32 / 255, green: 39 / 255, blue: 42 / 255)
    private static let veilGround = Color(.sRGB, red: 28 / 255, green: 34 / 255, blue: 35 / 255)

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: desktop ? 14 : 12)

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

            if !row.poster.isEmpty {
                Picture(row.poster, .ambient)
                    .opacity(0.65)
                    .clipped()
                    .allowsHitTesting(false)
            } else {
                Color(ink: row.backdropColor)
                    .opacity(0.35)
                    .allowsHitTesting(false)
            }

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

    private var route: SeriesRoute {
        let singleEpisode = row.episodes.count == 1 ? row.episodes.first : nil
        return SeriesRoute(
            id: row.seriesId,
            source: "profile-history",
            color: row.backdropColor,
            season: singleEpisode?.season ?? row.season,
            episode: singleEpisode?.episode,
            hasAired: true
        )
    }

    @ViewBuilder
    private var headerView: some View {
        if desktop {
            desktopHeader
                .padding(.leading, 14)
                .padding(.trailing, Spacing.s16)
                .padding(.vertical, 14)
        } else {
            phoneHeader
                .padding(Spacing.s12)
                .frame(minHeight: 84)
        }
    }

    /// The web's phone row (`max-md:` in `diaryStyles.ts`): the 40×60
    /// poster beside the show and the code line. Deviation: the web puts the
    /// source's logo and the runtime on the show's line; at the Duo's closed
    /// card (~190 pt beside the poster) that leaves the show ~80 pt, so they
    /// sit at the code line's end instead and the show shares its line only
    /// with the action, wrapping to a second rather than truncate (the
    /// episode name gives way first).
    private var phoneHeader: some View {
        HStack(alignment: .center, spacing: Spacing.s12) {
            NavigationLink(value: route) {
                posterArt(radius: 8, width: 40, height: 60)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
            .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(alignment: .top, spacing: Spacing.s12) {
                    NavigationLink(value: route) {
                        titleLine(desktop: false)
                    }
                    .buttonStyle(TileButton())
                    .accessibilityLabel(spokenLine)

                    actionControl
                }

                HStack(spacing: Spacing.s12) {
                    NavigationLink(value: route) {
                        codeLine(desktop: false)
                    }
                    .buttonStyle(TileButton())
                    .accessibilityHidden(true)
                    .layoutPriority(-1)

                    HStack(spacing: Spacing.s8) {
                        if let source = row.source {
                            sourceMark(source)
                        }
                        runtime(desktop: false)
                    }
                    .fixedSize()
                }
                .frame(minHeight: 24)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// The phone row's poster, title and code line are one link three times:
    /// VoiceOver gets the title's, saying what all three show.
    private var spokenLine: String {
        let isNew = !isOwner && row.isNewToYou
        let episode = row.episodeTitle.flatMap { $0.isEmpty ? nil : $0 } ?? row.countText
        return [row.title, isNew ? "New to you" : nil, row.range, episode].compactMap(\.self).joined(separator: ", ")
    }

    /// The web's md row: the poster, the title over the code line, the
    /// source's tag and the runtime 20 apart, then the action.
    private var desktopHeader: some View {
        HStack(alignment: .center, spacing: Spacing.s20) {
            NavigationLink(value: route) {
                HStack(alignment: .center, spacing: Spacing.s20) {
                    posterArt(radius: 10, width: 56, height: 84)

                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        titleLine(desktop: true)
                        codeLine(desktop: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            HStack(spacing: Spacing.s20) {
                if let source = row.source {
                    sourceTag(source)
                }
                runtime(desktop: true)
            }

            actionControl
        }
    }

    /// The show: `text-[20px] leading-7 tracking-[-0.005em]` semibold from
    /// md, `text-[16px] leading-6` on a phone.
    private func titleLine(desktop: Bool) -> some View {
        HStack(spacing: desktop ? 10 : Spacing.s8) {
            Text(row.title)
                .kitFont(
                    .title3,
                    size: desktop ? 20 : 16,
                    lineHeight: desktop ? 28 : 24,
                    tracking: desktop ? -0.005 : 0
                )
                .foregroundStyle(.white)
                .lineLimit(desktop ? 1 : 2)
                .multilineTextAlignment(.leading)

            if !isOwner && row.isNewToYou {
                NewToYouTag(variant: .inline, compact: !desktop)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(.rect)
    }

    /// The code and the episode's title (a run: its count): `text-[14px]
    /// leading-5` white/85 from md, `text-[13px] leading-[18px]` on a phone;
    /// "Marked in one go" from md only, as the web keeps the phone's line
    /// for the range and count.
    private func codeLine(desktop: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            BadgePill(text: row.range, variant: .code(minWidth: 54, height: 22))
                .fixedSize(horizontal: true, vertical: false)

            Group {
                if let epTitle = row.episodeTitle, !epTitle.isEmpty {
                    Text(epTitle)
                } else if let countText = row.countText, !countText.isEmpty {
                    // A run's count gives way on a narrow card ("2 ep.",
                    // then nothing): the code says the range already, and
                    // the runtime beside it must not push the card wider.
                    ViewThatFits(in: .horizontal) {
                        Text(countText)
                        Text(countText.replacingOccurrences(of: " episodes", with: " ep."))
                        Color.clear.frame(width: 0, height: 0)
                    }
                    .monospacedDigit()
                }
            }
            .kitFont(desktop ? .bodySm : .meta, lineHeight: desktop ? 20 : 18)
            .foregroundStyle(.white.opacity(0.85))
            .lineLimit(1)

            if desktop && row.bulk {
                bulkBadge
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(.rect)
    }

    /// `text-[22px] leading-7` from md, `text-[15px] leading-6` on a phone;
    /// semibold, tabular.
    private func runtime(desktop: Bool) -> some View {
        Text(row.runtimeText)
            .kitFont(.title3, size: desktop ? 22 : 15, lineHeight: desktop ? 28 : 24)
            .monospacedDigit()
            .foregroundStyle(.white)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
    }

    private func posterArt(radius: CGFloat, width: CGFloat, height: CGFloat) -> some View {
        Picture(row.poster, .poster, radius: radius, title: row.title)
            .frame(width: width, height: height)
            .posterDropShadow(cornerRadius: radius, opacity: 0.35, radius: 10, y: 4)
    }

    @ViewBuilder
    private var actionControl: some View {
        if isOwner {
            MoreCircleButton(accessibilityLabel: "More actions for \(row.title)") { frame in
                onOpenRemote(frame)
            }
        } else {
            CircleActionButton(
                glyph: .bookmark20,
                activeGlyph: .bookmarkFilled24,
                isActive: onWatchlist,
                size: 32,
                isDisabled: isWatchlistBusy,
                accessibilityLabel: onWatchlist
                    ? "Remove \(row.title) from watchlist"
                    : "Add \(row.title) to watchlist"
            ) {
                onToggleWatchlist()
            }
        }
    }

    /// The web's `BulkBadge`: 11 pt semibold white/80 on white/8, md only.
    private var bulkBadge: some View {
        HStack(spacing: 5) {
            GlyphIcon(glyph: .info14, size: 13)
                .accessibilityHidden(true)
            Text("Marked in one go")
                .kitFont(.overline, tracking: 0)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
        .foregroundStyle(.white.opacity(0.8))
        .padding(.horizontal, Spacing.s8)
        .frame(height: 22)
        .background(.white.opacity(0.08), in: .rect(cornerRadius: 6))
    }

    /// The web's `SourceTag`: the 14 pt logo and the label, caption white/60
    /// in a 24 pt outline.
    private func sourceTag(_ source: WatchRecord.Source) -> some View {
        HStack(spacing: Spacing.s6) {
            if let logo = source.logo, !logo.isEmpty {
                LogoMark(url: logo, slot: .icon) {
                    Color.white.opacity(0.1)
                }
                .frame(width: 14, height: 14)
                .clipShape(.circle)
            } else {
                GlyphIcon(glyph: .eye13, size: 12)
                    .foregroundStyle(.white.opacity(0.7))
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
    }

    /// The web's `SourceMark`: the 16 pt logo alone, never pressable.
    @ViewBuilder
    private func sourceMark(_ source: WatchRecord.Source) -> some View {
        if let logo = source.logo, !logo.isEmpty {
            LogoMark(url: logo, slot: .icon) {
                Color.white.opacity(0.1)
            }
            .frame(width: 16, height: 16)
            .clipShape(.circle)
            .accessibilityLabel(source.label)
        } else {
            GlyphIcon(glyph: .eye13, size: 14)
                .foregroundStyle(.white)
                .frame(width: 16, height: 16)
                .accessibilityLabel(source.label)
        }
    }

    private var episodesRunView: some View {
        let shown = expandedRun ? row.episodes : Array(row.episodes.prefix(3))
        let indentLeading: CGFloat = desktop ? 90 : 64
        let trailingPad: CGFloat = desktop ? Spacing.s16 : Spacing.s12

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
                                .kitFont(desktop ? .bodySm : .meta, lineHeight: desktop ? 20 : 18)
                                .foregroundStyle(.white.opacity(0.85))
                                .lineLimit(1)
                        }

                        Spacer(minLength: 0)

                        if let lineSource = episode.source,
                           let logo = lineSource.logo, !logo.isEmpty {
                            LogoMark(url: logo, slot: .icon) {
                                Color.clear
                            }
                            .frame(width: 14, height: 14)
                            .clipShape(.circle)
                        }

                        Text(episode.runtimeText)
                            .kitFont(.meta, lineHeight: 18)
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
                FoldPill(
                    totalCount: row.episodes.count,
                    expanded: $expandedRun,
                    compact: true
                )
                .padding(.top, 10)
                .padding(.bottom, desktop ? Spacing.s4 : Spacing.s6)
            }
        }
        .padding(.leading, indentLeading)
        .padding(.trailing, trailingPad)
        .padding(.bottom, desktop ? Spacing.s8 : Spacing.s6)
    }
}
