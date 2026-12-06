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

    var body: some View {
        VStack(alignment: .leading, spacing: pose.bandHeadGap) {
            SectionHeader(title: .seriesInformation)
            if pose == .wide {
                WideFacts(series: series)
            } else {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    ForEach(Array(series.information.enumerated()), id: \.offset) { _, fact in
                        FactItem(fact: fact, network: series.network)
                    }
                    InformationLinks(series: series)
                }
            }
        }
    }
}

/// Open wide: a grid of four, two columns a pane, the band over the fold
/// left empty (the board's `203 203 0 171 171` with 16 between).
private struct WideFacts: View {
    let series: Series

    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        let rows = stride(from: 0, to: series.information.count, by: 4).map {
            Array(series.information[$0..<min($0 + 4, series.information.count)])
        }
        let column = max(0, ((leadingPane ?? 0) - Spacing.s16) / 2)
        Grid(alignment: .topLeading, horizontalSpacing: Spacing.s16, verticalSpacing: Spacing.s24) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                GridRow {
                    ForEach(0..<4, id: \.self) { index in
                        if index == 2 {
                            // The fold's band: 40 less the two gaps around it.
                            Color.clear.frame(width: Spacing.foldGap - Spacing.s16 * 2, height: 0)
                        }
                        Group {
                            if index < row.count {
                                FactItem(fact: row[index], network: series.network)
                            } else {
                                Color.clear.frame(height: 0)
                            }
                        }
                        .frame(width: index < 2 ? column : nil, alignment: .topLeading)
                        .frame(maxWidth: index < 2 ? nil : .infinity, alignment: .topLeading)
                    }
                }
            }
            GridRow {
                InformationLinks(series: series)
                    .gridCellColumns(5)
            }
        }
    }
}

/// One fact. The network's value is its wordmark when the API has one.
private struct FactItem: View {
    let fact: Series.Fact
    let network: Series.Network?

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
        }
        .accessibilityElement(children: .combine)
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
                Picture(network.logo, .logo)
                    .frame(width: 96, height: 24, alignment: .leading)
                    // The web's brightness(0) invert(1): every pixel white.
                    .colorMultiply(.black)
                    .colorInvert()
            } else {
                Picture(network.logo, .logo)
                    .frame(maxWidth: 96 - Spacing.s4 * 2, maxHeight: 24 - Spacing.s4 * 2, alignment: .leading)
                    .padding(Spacing.s4)
                    .background(.white.opacity(0.92), in: .rect(cornerRadius: 6))
            }
        }
        .accessibilityElement()
        .accessibilityLabel(network.name)
    }
}

/// Links: IMDb and TMDB, each with the external icon, 16 apart, opening in
/// the browser (`Links`). The web's Official site needs the series' website,
/// which the app's answer doesn't carry yet.
private struct InformationLinks: View {
    let series: Series

    @Environment(\.legibilityWeight) private var legibility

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
                Image(Glyph.external13.image(bold: legibility == .bold))
                    .foregroundStyle(.white.opacity(0.4))
                    .accessibilityHidden(true)
            }
            .frame(minHeight: 24)
            .contentShape(Rectangle().inset(by: -Spacing.s8))
        }
        .accessibilityHint(Text(.opensInBrowser))
    }
}
