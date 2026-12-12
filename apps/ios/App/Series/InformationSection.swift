import Artwork
import Core
import SwiftUI

/// Information (the web's `Information`; Show · lower page): mirrors web's
/// semantic column grouping and clean `bodySm` typography (`text-body-sm`,
/// white/60 label over white value, `24 pt` vertical item spacing):
/// - **Open landscape (`pose == .wide`):** 3 columns (`40 pt` column gap):
///   - Col 1: Original title, Status, Next season, Type, Aired
///   - Col 2: Country of origin, Spoken languages, Episodes (and any additional facts)
///   - Col 3: Network (with 32 pt wordmark), Links
/// - **Open portrait (`pose == .tall`):** 2 columns (`32 pt` column gap):
///   - Col 1: Group 1 facts
///   - Col 2: Group 2 facts + Network + Links
/// - **Closed (`pose == .closed`):** 1 column (`24 pt` vertical item gap)
struct InformationSection: View {
    let series: Series

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize

    private static let primaryLabels: Set<String> = [
        "Original title", "Status", "Next season", "Type", "Aired",
    ]
    private static let networkLabel = "Network"

    var body: some View {
        let grouped = partition(series.information)
        let effectivePose: Pose = typeSize.isAccessibilitySize ? .closed : pose
        return VStack(alignment: .leading, spacing: pose.bandHeadGap) {
            SectionHeader(title: .seriesInformation)
            switch effectivePose {
            case .wide:
                HStack(alignment: .top, spacing: Spacing.s40) {
                    factColumn(grouped.primary)
                    factColumn(grouped.secondary)
                    VStack(alignment: .leading, spacing: Spacing.s24) {
                        ForEach(Array(grouped.network.enumerated()), id: \.offset) { _, fact in
                            factView(fact)
                        }
                        InformationLinks(series: series)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            case .tall:
                HStack(alignment: .top, spacing: Spacing.s32) {
                    factColumn(grouped.primary)
                    VStack(alignment: .leading, spacing: Spacing.s24) {
                        ForEach(Array(grouped.secondary.enumerated()), id: \.offset) { _, fact in
                            factView(fact)
                        }
                        ForEach(Array(grouped.network.enumerated()), id: \.offset) { _, fact in
                            factView(fact)
                        }
                        InformationLinks(series: series)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            case .closed:
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    ForEach(Array(grouped.primary.enumerated()), id: \.offset) { _, fact in
                        factView(fact)
                    }
                    ForEach(Array(grouped.secondary.enumerated()), id: \.offset) { _, fact in
                        factView(fact)
                    }
                    ForEach(Array(grouped.network.enumerated()), id: \.offset) { _, fact in
                        factView(fact)
                    }
                    InformationLinks(series: series)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private func factColumn(_ facts: [Series.Fact]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                factView(fact)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func factView(_ fact: Series.Fact) -> some View {
        FactItem(
            fact: fact,
            network: series.network,
            nextSeason: fact.label == "Next season" ? series.nextSeason : nil
        )
    }

    private func partition(_ facts: [Series.Fact]) -> (primary: [Series.Fact], secondary: [Series.Fact], network: [Series.Fact]) {
        var primary: [Series.Fact] = []
        var secondary: [Series.Fact] = []
        var network: [Series.Fact] = []
        for fact in facts {
            if Self.primaryLabels.contains(fact.label) {
                primary.append(fact)
            } else if fact.label == Self.networkLabel {
                network.append(fact)
            } else {
                secondary.append(fact)
            }
        }
        return (primary, secondary, network)
    }
}

/// One fact (web `Information.tsx` `Item`): label in `bodySm` white/60 over
/// value in `bodySm` white, `4 pt` apart (`12 pt` when drawing a network logo).
/// The country, each spoken language and the network open their landings
/// (the fact's `parts`), looking as the words do, as the web's links at rest.
/// "Next season" draws its confidence meter and reason underneath in `meta` white/60.
private struct FactItem: View {
    let fact: Series.Fact
    let network: Series.Network?
    let nextSeason: Series.NextSeason?

    private var showsLogo: Bool {
        if let network, fact.value == network.name, !network.logo.isEmpty {
            return true
        }
        return false
    }

    /// The landing the whole value opens (the network's wordmark).
    private var route: DiscoverRoute? {
        guard fact.parts.count == 1, let target = fact.parts.first?.target else { return nil }
        return DiscoverRoute(target)
    }

    private var linked: Bool {
        fact.parts.contains { $0.target != nil }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: showsLogo ? Spacing.s12 : Spacing.s4) {
            Text(fact.label)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
            if let network, showsLogo {
                if let route {
                    // The 96 × 32 box reaches 6 up and down to 44.
                    NavigationLink(value: route) { NetworkWordmark(network: network) }
                        .buttonStyle(.inlineLink(top: 6, bottom: 6))
                        .accessibilityLabel(Text(verbatim: network.name))
                } else {
                    NetworkWordmark(network: network)
                }
            } else if linked {
                LinkedWords(parts: fact.parts, token: .bodySm, wraps: true)
                    .foregroundStyle(.white)
            } else {
                Text(fact.value)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let nextSeason, !nextSeason.reason.isEmpty {
                HStack(alignment: .top, spacing: Spacing.iconGap) {
                    ConfidenceMeter(confidence: nextSeason.confidence)
                        .frame(height: 18, alignment: .center)
                    Text(nextSeason.reason)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        // Linked, each link is its own button after the label.
        .accessibilityElement(children: linked ? .contain : .combine)
    }
}

/// Confidence meter (DESIGN.md, Components): 3 steps 3 wide, 5 / 7 / 9 tall,
/// gap 1.5, current colour at 60% / 14%.
struct ConfidenceMeter: View {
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

/// The network's wordmark (web `NetworkWordmark`: `h-8 w-24` = 96 × 32):
/// left-aligned, whitened when `silhouette` is true, otherwise in its own
/// colours on a white/92 chip (`r6`, `4 pt` padding).
private struct NetworkWordmark: View {
    let network: Series.Network

    var body: some View {
        Group {
            if network.silhouette {
                LogoMark(url: network.logo, slot: .logo, alignment: .leading) {
                    Text(network.name)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white)
                }
                .frame(width: 96, height: 32, alignment: .leading)
                // The web's brightness(0) invert(1): every pixel white.
                .colorMultiply(.black)
                .colorInvert()
            } else {
                LogoMark(url: network.logo, slot: .logo, alignment: .leading) {
                    Text(network.name)
                        .kitFont(.bodySm)
                        .foregroundStyle(Color.rkText)
                }
                .frame(maxWidth: 96 - Spacing.s4 * 2, maxHeight: 32 - Spacing.s4 * 2, alignment: .leading)
                .padding(Spacing.s4)
                .background(.white.opacity(0.92), in: .rect(cornerRadius: 6))
            }
        }
        .accessibilityElement()
        .accessibilityLabel(network.name)
    }
}

/// Links (web `Information.tsx` `Links`): IMDb, TMDB and Official site (when sent),
/// `bodySm` regular white with `external13` at white/40, `16 pt` apart, 44 pt tap target.
private struct InformationLinks: View {
    let series: Series

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(.informationLinks)
                .kitFont(.bodySm)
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

    private func link(_ label: Text, to url: URL) -> some View {
        Link(destination: url) {
            HStack(spacing: Spacing.iconGap) {
                label
                    .kitFont(.bodySm)
                    .foregroundStyle(.white)
                GlyphIcon(glyph: .external13, textStyle: .footnote)
                    .foregroundStyle(.white.opacity(0.4))
                    .accessibilityHidden(true)
            }
            .frame(minHeight: 20)
            .padding(.vertical, 12)
            .contentShape(.rect)
            .padding(.vertical, -12)
        }
        .accessibilityHint(Text(.opensInBrowser))
    }
}
