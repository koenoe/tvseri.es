import Core
import SwiftUI

/// Web `YearGlance` (`YearHeader` + `WeekChart` + hairline `Tiles`): no boxed
/// container around KPIs! Large year numeral (`48` `< md` / `64` `>= md`) + Share
/// button, editorial summary sentence, 53-week thin-stem chart (`h: 88` / `150`),
/// month axis + streak bracket, and 6 hairline-divided KPI cells (`2-col` / `3-col`).
struct ProfileStatsGlanceSection: View {
    let year: Int
    let glance: ProfileStats.Glance
    let shareURL: URL?

    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction

    private static let singleLetterMonths = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
    private static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            headerRow

            weekChart

            kpiGrid
        }
    }

    private var headerRow: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(alignment: .center, spacing: Spacing.s16) {
                Text(String(year))
                    .font(
                        Font.custom(KitFont.Face.inter.name, size: kitWide ? 64 : 48, relativeTo: .largeTitle)
                            .weight(.bold)
                    )
                    .monospacedDigit()
                    .foregroundStyle(.white)

                Spacer(minLength: 0)

                if let shareURL {
                    if kitWide {
                        ShareLink(item: shareURL) {
                            HStack(spacing: Spacing.s8) {
                                GlyphIcon(glyph: .share22, size: 16, textStyle: .subheadline)
                                Text("Share")
                            }
                        }
                        .buttonStyle(.borderedCapsule(.sm, leadingIcon: true))
                    } else {
                        ShareLink(item: shareURL) {
                            GlyphIcon(glyph: .share22, size: 18)
                                .foregroundStyle(.white)
                        }
                        .buttonStyle(.glassCircle(40, roomy: true))
                    }
                }
            }

            if let headline = glance.headline, !headline.isEmpty {
                Text(headline)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
            }

            Text(glance.sentence)
                .kitFont(.body)
                .foregroundStyle(.white.opacity(0.8))
        }
    }

    private var weekChart: some View {
        let counts = padded53(glance.weeklyCounts)
        let peak = max(1, counts.max() ?? 1)
        let chartHeight: CGFloat = kitWide ? 150 : 88

        let ghost = redaction.drawsStatsGhost

        return VStack(alignment: .leading, spacing: Spacing.s6) {
            GeometryReader { proxy in
                HStack(alignment: .bottom, spacing: Self.barGap(width: proxy.size.width, nominal: kitWide ? 10 : 4)) {
                    ForEach(Array(counts.enumerated()), id: \.offset) { index, value in
                        let inFuture = glance.currentWeekIndex.map { index > $0 } ?? false
                        // Loading: every week a flat ghost at a third of the
                        // chart (the web's `WEEK_GHOST`), no peak or this week lit.
                        let color: Color = if ghost {
                            StatsGhost.fill
                        } else if index == glance.peakWeekIndex && value > 0 {
                            .white
                        } else if index == glance.currentWeekIndex {
                            .cyan
                        } else if value > 0 && !inFuture {
                            .white.opacity(0.22)
                        } else {
                            .white.opacity(0.08)
                        }
                        let barHeight: CGFloat = if ghost {
                            chartHeight * StatsGhost.barShare
                        } else if inFuture || value == 0 {
                            inFuture ? 3 : 2
                        } else {
                            max(4, CGFloat(value) / CGFloat(peak) * chartHeight)
                        }

                        Capsule()
                            .fill(color)
                            .frame(maxWidth: .infinity)
                            .frame(height: barHeight)
                            .recordsSnapshotFrame("chart-week-\(index)")
                    }
                }
                .frame(width: proxy.size.width, height: proxy.size.height, alignment: .bottom)
            }
            .frame(height: chartHeight)

            monthAxis

            // The bracket's row is always there (the web's `h-9`), so a year
            // without a streak, or its ghost, puts the tiles where they land.
            streakBracketRow(ghost ? nil : glance.streakBracket)
        }
    }

    /// The bars' gap: the form's, or less where 53 bars of `minBar` (the
    /// web's line) wouldn't fit beside it, so a bar never loses its width.
    nonisolated static func barGap(width: CGFloat, nominal: CGFloat, minBar: CGFloat = 2) -> CGFloat {
        max(0, min(nominal, (width - 53 * minBar) / 52))
    }

    private func streakBracketRow(_ bracket: ProfileStats.StreakBracket?) -> some View {
        Color.clear
            .frame(height: 28)
            .overlay(alignment: .topLeading) {
                if let bracket, !bracket.label.isEmpty {
                    streakBracketView(bracket)
                }
            }
            .padding(.top, 2)
    }

    @ViewBuilder
    private var monthAxis: some View {
        if kitWide {
            HStack(spacing: 0) {
                ForEach(Self.shortMonths, id: \.self) { label in
                    Text(label)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.leading, Spacing.s4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .overlay(alignment: .leading) {
                            Rectangle()
                                .fill(.white.opacity(0.08))
                                .frame(width: 1)
                        }
                }
            }
        } else {
            HStack(spacing: 0) {
                ForEach(Array(Self.singleLetterMonths.enumerated()), id: \.offset) { _, letter in
                    Text(letter)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(maxWidth: .infinity)
                }
            }
        }
    }

    private func streakBracketView(_ bracket: ProfileStats.StreakBracket) -> some View {
        let start = CGFloat(max(0, min(52, bracket.startWeek))) / 52
        let end = CGFloat(max(bracket.startWeek + 1, min(52, bracket.endWeek))) / 52

        return GeometryReader { proxy in
            let w = proxy.size.width
            let spanW = max(24, w * (end - start))
            let startX = min(w - spanW, w * start)

            VStack(alignment: .center, spacing: Spacing.s4) {
                Path { path in
                    path.move(to: CGPoint(x: 0, y: 0))
                    path.addLine(to: CGPoint(x: 0, y: 5))
                    path.addLine(to: CGPoint(x: spanW, y: 5))
                    path.addLine(to: CGPoint(x: spanW, y: 0))
                }
                .stroke(.white.opacity(0.3), lineWidth: 1)
                .frame(width: spanW, height: 6)

                Text(bracket.label)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: true, vertical: false)
            }
            .offset(x: startX)
        }
        .frame(height: 28)
    }

    private var kpiGrid: some View {
        let count = kitWide ? 3 : 2
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: kitWide ? 0 : Spacing.s16, alignment: .top),
            count: count
        )

        return LazyVGrid(columns: columns, spacing: kitWide ? Spacing.s24 : Spacing.s20) {
            ForEach(Array(glance.tiles.enumerated()), id: \.element.id) { index, tile in
                kpiCell(tile, index: index)
            }
        }
    }

    private func kpiCell(_ tile: ProfileStats.Tile, index: Int) -> some View {
        let isFirstColWide = index % 3 == 0

        return VStack(alignment: .leading, spacing: Spacing.s4) {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: glyph(for: tile.id), size: 13)
                    .accessibilityHidden(true)
                Text(tile.label)
                    .kitFont(.meta)
                    .lineLimit(1)
                    .recordsSnapshotFrame("stats-tile-label-\(index)")
            }
            .foregroundStyle(.white.opacity(0.6))

            Text(tile.value)
                .font(
                    Font.custom(KitFont.Face.inter.name, size: kitWide ? 32 : 24, relativeTo: .title)
                        .weight(.bold)
                )
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)

            // Always a third line (the web's `h-5` Delta row), so tiles
            // without a change keep the row's height.
            if let delta = tile.deltaText, !delta.isEmpty {
                HStack(spacing: 3) {
                    if tile.deltaTone != .neutral && tile.deltaTone != .unknown {
                        Image(systemName: tile.deltaTone == .cyan ? "arrow.up" : "arrow.down")
                            .font(.system(size: 11, weight: .semibold))
                            .accessibilityHidden(true)
                    }
                    Text(delta)
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                }
                .foregroundStyle(redaction.drawsStatsGhost ? .white.opacity(0.6) : deltaColor(tile.deltaTone))
            } else if let sub = tile.subtext, !sub.isEmpty {
                Text(sub)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            } else {
                Text(verbatim: " ")
                    .kitFont(.caption)
                    .hidden()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, kitWide ? 0 : 14)
        .padding(.horizontal, kitWide ? (isFirstColWide ? 0 : 18) : 0)
        .overlay(alignment: .top) {
            if !kitWide {
                Rectangle().fill(.white.opacity(0.08)).frame(height: 1)
            }
        }
        .overlay(alignment: .leading) {
            if kitWide && !isFirstColWide {
                Rectangle().fill(.white.opacity(0.08)).frame(width: 1)
            }
        }
    }

    private func glyph(for id: ProfileStats.Tile.ID) -> Glyph {
        switch id {
        case .average: .calendar13
        case .episodes: .eye13
        case .favourites: .heart13
        case .runtime: .clock13
        case .series: .season13
        case .streak: .binge13
        case .unknown: .eye13
        }
    }

    private func deltaColor(_ tone: ProfileStats.Tile.DeltaTone) -> Color {
        switch tone {
        case .cyan: .cyan
        case .pink: .pinkLight
        case .neutral, .unknown: .white.opacity(0.6)
        }
    }

    private func padded53(_ raw: [Int]) -> [Int] {
        if raw.count >= 53 { return Array(raw.prefix(53)) }
        if raw.isEmpty { return Array(repeating: 0, count: 53) }
        return raw + Array(repeating: 0, count: 53 - raw.count)
    }
}
