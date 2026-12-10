import Core
import SwiftUI

/// A landing's hero (the web's `LandingHero` at phone width): the crumb
/// back to Discover and the kind's index, the name (a network's logo), its
/// meta line, the line under it, the facts, the chips to related landings,
/// and the Spotlight pick. Open wide the words sit left of the fold and the
/// Spotlight right of it, as the web's title-and-tile hero.
struct LandingHeroView: View {
    let hero: Landing.Hero
    let kind: LandingKind

    var body: some View {
        FoldPanes(stackSpacing: Spacing.s40) {
            words
        } trailing: {
            if let spotlight = hero.spotlight {
                LandingSpotlight(spotlight: spotlight)
            }
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 0) {
            LandingCrumb(crumb: hero.crumb, target: hero.crumbTarget)
            title
                .padding(.top, Spacing.s12)
            if !hero.meta.isEmpty {
                MetaRow(items: hero.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph) })
                    .padding(.top, Spacing.s12)
            }
            if !hero.line.isEmpty {
                Text(verbatim: hero.line)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, Spacing.s12)
            }
            if !hero.facts.isEmpty {
                LandingFacts(facts: hero.facts)
                    .padding(.top, Spacing.s24)
            }
            if !hero.chips.isEmpty {
                LandingChips(heading: hero.chipsHeading, chips: hero.chips)
                    .padding(.top, Spacing.s40)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var title: some View {
        if let logo = hero.logo, !logo.src.isEmpty {
            LogoMark(network: logo.src, name: hero.title, alignment: .leading, size: CGSize(width: 48 * min(max(logo.ratio, 1), 6), height: 48))
                .kitFont(.display)
                .foregroundStyle(.white)
                .modifier(Silhouette(on: logo.silhouette))
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: hero.title))
                .accessibilityAddTraits(.isHeader)
        } else {
            Text(verbatim: hero.title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
        }
    }
}

/// The web's `LandingCrumb`: "Discover", then the kind's index when it has
/// one, meta white/60. "Discover" goes back to Discover's first page.
private struct LandingCrumb: View {
    let crumb: String
    let target: LandingTarget?

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            Button { navigator?.backToDiscover() } label: {
                Text(.tabDiscover).frame(minHeight: 44).contentShape(.rect)
            }
            .buttonStyle(.plain)
            if !crumb.isEmpty {
                GlyphIcon(glyph: .chevronRight13, size: 12, textStyle: .footnote)
                    .accessibilityHidden(true)
                if let route = target.flatMap(DiscoverRoute.init) {
                    NavigationLink(value: route) {
                        Text(verbatim: crumb).frame(minHeight: 44).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                } else {
                    Text(verbatim: crumb)
                }
            }
        }
        .kitFont(.meta)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.vertical, -Spacing.s12)
        .accessibilityElement(children: .contain)
    }
}

/// The web's `LandingFacts`: each value in title3 over its caption, two
/// to a row closed (the web's phone grid), four across otherwise.
private struct LandingFacts: View {
    let facts: [Landing.Fact]

    @Environment(\.pose) private var pose

    var body: some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s24, alignment: .topLeading), count: pose == .closed ? 2 : 4)
        LazyVGrid(columns: columns, alignment: .leading, spacing: Spacing.s20) {
            ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    Text(verbatim: fact.value)
                        .kitFont(.title3)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Text(verbatim: fact.caption)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .combine)
            }
        }
    }
}

/// The web's `LandingChips`: the heading, then the keyword chips, each
/// opening its landing.
private struct LandingChips: View {
    let heading: String
    let chips: [LandingChip]

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if !heading.isEmpty {
                Text(verbatim: heading)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            KeywordChips(chips: items, label: .landingRelated)
        }
    }

    private var items: [KeywordChips.Chip] {
        chips.compactMap { chip in
            guard let route = DiscoverRoute(chip.target) else { return nil }
            return KeywordChips.Chip(id: "\(chip.target.kind.rawValue)-\(chip.target.slug ?? "")", label: chip.label) {
                navigator?.open(route)
            }
        }
    }
}
