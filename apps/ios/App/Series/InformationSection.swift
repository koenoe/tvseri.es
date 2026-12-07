import Core
import SwiftUI

/// Information (the web's `Information`; Show · lower page): each fact's
/// label in `meta` white/60 over its value in `bodySm`, 4 apart. Closed and
/// held tall one column, 16 apart (the web's phone column). Open wide four
/// columns, two a display meeting at the fold, rows 24 apart, the facts in
/// the web's order row by row, then Links across a whole row so no column
/// dangles.
struct InformationSection: View {
    let series: Series

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        VStack(alignment: .leading, spacing: pose.bandHeadGap) {
            SectionHeader(title: .seriesInformation)
            // The board's `203 203 | 171 171` open wide: two columns a
            // display, 16 between, rows 24 apart; one column, 16 apart,
            // closed and held tall (and closed landscape).
            RowGrid(
                columns: kitWide ? 4 : 1,
                split: kitWide ? leadingPane : nil,
                columnGap: Spacing.s16,
                rowGap: kitWide ? Spacing.s24 : Spacing.s16
            ) {
                ForEach(Array(series.information.enumerated()), id: \.offset) { _, fact in
                    FactItem(
                        fact: fact,
                        network: series.network,
                        nextSeason: fact.label == "Next season" ? series.nextSeason : nil
                    )
                }
                InformationLinks(series: series)
                    .gridSpan(.row)
            }
        }
    }
}

/// One fact. The network's value is its wordmark when the API has one;
/// "Next season" draws its confidence meter and reason underneath when sent.
private struct FactItem: View {
    let fact: Series.Fact
    let network: Series.Network?
    let nextSeason: Series.NextSeason?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(fact.label)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
            if let network, fact.value == network.name, !network.logo.isEmpty {
                NetworkWordmark(network: network)
            } else {
                Text(fact.value)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let nextSeason, !nextSeason.reason.isEmpty {
                HStack(alignment: .top, spacing: Spacing.iconGap) {
                    ConfidenceMeter(confidence: nextSeason.confidence)
                        .frame(height: 20, alignment: .center)
                    Text(nextSeason.reason)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Confidence meter (DESIGN.md, Components): 3 steps 3 wide, 5 / 7 / 9 tall,
/// gap 1.5, current colour at 100% / 14%.
private struct ConfidenceMeter: View {
    let confidence: Series.NextSeason.Confidence?

    private static let heights: [CGFloat] = [5, 7, 9]

    var body: some View {
        HStack(alignment: .bottom, spacing: 1.5) {
            ForEach(0..<3, id: \.self) { index in
                RoundedRectangle(cornerRadius: 1)
                    .fill(.white.opacity(index < lit ? 0.6 : 0.14))
                    .frame(width: 3, height: Self.heights[index])
            }
        }
        .accessibilityHidden(true)
    }

    private var lit: Int {
        switch confidence {
        case .low: 1
        case .medium: 2
        case .high: 3
        case .unknown, nil: 0
        }
    }
}

/// The network's wordmark (the web's `NetworkWordmark`): 24 tall on the
/// board, left-aligned in the web's 96 × 32 box; drawn white unless it can't
/// be whitened, then in its own colours on a white/92 chip (r6, 4 in).
private struct NetworkWordmark: View {
    let network: Series.Network

    var body: some View {
        Group {
            if network.silhouette {
                LogoMark(network: network.logo, name: network.name, alignment: .leading)
                    .frame(width: 96, height: 24, alignment: .leading)
                    // The web's brightness(0) invert(1): every pixel white.
                    .colorMultiply(.black)
                    .colorInvert()
            } else {
                LogoMark(network: network.logo, name: network.name, alignment: .leading)
                    .frame(maxWidth: 96 - Spacing.s4 * 2, maxHeight: 24 - Spacing.s4 * 2, alignment: .leading)
                    .padding(Spacing.s4)
                    .background(.white.opacity(0.92), in: .rect(cornerRadius: 6))
            }
        }
        .accessibilityElement()
        .accessibilityLabel(network.name)
    }
}

/// Links: IMDb, TMDB and Official site (when sent), each with the external
/// icon, 16 apart, opening in the browser (`Links`).
private struct InformationLinks: View {
    let series: Series


    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(.informationLinks)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
            FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
                if let imdb = series.imdb?.url.flatMap(URL.init(string:)) {
                    link(Text(verbatim: "IMDb"), to: imdb)
                }
                if let tmdb = URL(string: "https://www.themoviedb.org/tv/\(series.id)") {
                    link(Text(verbatim: "TMDB"), to: tmdb)
                }
                if let website = series.website.flatMap(URL.init(string:)) {
                    link(Text(.informationOfficialSite), to: website)
                }
            }
        }
    }

    /// The board's k-link at its 24 pt row: 14/20 at 500, white/80, the
    /// external icon 6 after it at white/40; a 44 pt target.
    private func link(_ label: Text, to url: URL) -> some View {
        Link(destination: url) {
            HStack(spacing: Spacing.iconGap) {
                label
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                GlyphIcon(glyph: .external13, textStyle: .footnote)
                    .foregroundStyle(.white.opacity(0.4))
                    .accessibilityHidden(true)
            }
            .frame(minHeight: 24)
            .padding(.vertical, 10)
            .contentShape(.rect)
            .padding(.vertical, -10)
        }
        .accessibilityHint(Text(.opensInBrowser))
    }
}
