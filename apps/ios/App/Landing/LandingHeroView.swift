import Core
import SwiftUI

/// A landing's hero (the web's `LandingHero`, `NetworkHero`, `CountryHero`
/// and the plain heading of Decade and Language): the crumb back to
/// Discover and the kind's index, the name (a network's logo, a country's
/// own name beside it), the meta line, the line, the facts, the chips to
/// related landings and the Spotlight under them, full width in every pose
/// (the web's tile moves beside the words only from 1024). A language's
/// script switch closes it.
struct LandingHeroView: View {
    let landing: Landing
    var retry: () async -> Void = {}

    @Environment(\.pose) private var pose
    @Binding var script: Landing.Scripts.Key?

    init(landing: Landing, script: Binding<Landing.Scripts.Key?> = .constant(nil), retry: @escaping () async -> Void = {}) {
        self.landing = landing
        self.retry = retry
        _script = script
    }

    private var hero: Landing.Hero { landing.hero }

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: 0) {
            words(wide: wide)
                // A country's 520 tall hero open wide, its words at the foot over the map.
                .frame(minHeight: landing.kind == .country && wide ? 520 - 24 : nil, alignment: .bottomLeading)
                .padding(.bottom, landing.kind == .country && wide ? 24 : 0)
            if let spotlight = hero.spotlight {
                LandingSpotlight(spotlight: spotlight)
                    .padding(.top, wide ? 48 : 40)
            } else if hero.spotlightFailed {
                // The web's failed tile (`SpotlightSkeleton look="failed"`):
                // the tile's size, saying what didn't load.
                SectionFailedSlot(title: landing.kind == .theme ? "Start here" : "The recommendation", height: wide ? 440 : 300, inset: false, retry: retry)
                    .padding(.top, wide ? 48 : 40)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func words(wide: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            LandingCrumb(crumb: hero.crumb, target: hero.crumbTarget, hub: hero.crumbHub)
            // `mt-2 mb-1` on a phone, none open wide; a network's logo `mt-2` at every width.
            let network = landing.kind == .network
            title(wide: wide)
                .padding(.top, wide && !network ? 0 : 8)
                .padding(.bottom, wide || network ? 0 : 4)
            let meta = hero.meta.filter { !$0.text.text(wide: wide).isEmpty }
            if !meta.isEmpty {
                MetaRow(items: meta.map { MetaItem(text: $0.text.text(wide: wide), glyph: $0.icon.glyph) })
                    .padding(.top, metaTop(wide: wide))
            }
            let line = hero.line.text(wide: wide)
            if !line.isEmpty {
                // A network's line stays body-sm at every width (`NetworkHero`).
                Text(verbatim: line)
                    .kitFont(wide && !network ? .body : .bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: network ? 560 : 600, alignment: .leading)
                    .padding(.top, 12)
            }
            if !hero.facts.isEmpty {
                LandingFacts(facts: hero.facts)
                    .padding(.top, wide ? 40 : 24)
            }
            if !hero.chips.isEmpty {
                LandingChips(heading: wide ? hero.chipsHeading : "", chips: hero.chips)
                    .padding(.top, chipsTop(wide: wide))
            }
            if let scripts = hero.scripts {
                ScrollView(.horizontal) {
                    SegmentedSwitch(
                        items: scripts.tabs.map { .init(id: $0.key.rawValue, label: $0.label, lang: $0.lang.isEmpty ? nil : $0.lang) },
                        selection: (script ?? scripts.tabs.first?.key)?.rawValue ?? "",
                        label: scripts.label
                    ) { key in script = Landing.Scripts.Key(rawValue: key) }
                    // A phone's strip runs to the screen's edges, its pills 8 in from the margin.
                    .padding(.horizontal, wide ? 8 : Spacing.page + 8)
                }
                .scrollIndicators(.hidden)
                .scrollClipDisabled()
                .padding(.horizontal, wide ? 0 : -Spacing.page)
                .padding(.top, wide ? 24 : 48)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// `mt-2`; a network's `mt-3 md:mt-4`.
    private func metaTop(wide: Bool) -> CGFloat {
        landing.kind == .network ? (wide ? 16 : 12) : 8
    }

    /// `mt-9` on a phone; open wide 8 under the heading (itself 40 down) or 24.
    private func chipsTop(wide: Bool) -> CGFloat {
        guard wide else { return 36 }
        return hero.chipsHeading.isEmpty ? 24 : 40
    }

    @ViewBuilder private func title(wide: Bool) -> some View {
        if let logo = hero.logo, !logo.src.isEmpty {
            NetworkHeroLogo(logo: logo, name: hero.title, wide: wide)
        } else {
            LandingTitle(title: hero.title, lang: hero.titleLang, native: hero.nativeName, wide: wide)
        }
    }
}

/// The name in display type; a country's own name after it in white/60,
/// on its own line closed and held tall, 16 after it open wide.
private struct LandingTitle: View {
    let title: String
    let lang: String
    let native: Landing.NativeName?
    let wide: Bool

    var body: some View {
        let name = Text(verbatim: title).typesettingLanguage(language(lang))
        Group {
            if let native {
                let own = Text(verbatim: native.text)
                    .typesettingLanguage(language(native.lang))
                    .foregroundStyle(.white.opacity(0.6))
                if wide {
                    Text("\(name)\u{2003}\(own)")
                } else {
                    Text("\(name)\n\(own)")
                }
            } else {
                name
            }
        }
        .kitFont(.display, evenLines: true)
        .foregroundStyle(.white)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityAddTraits(.isHeader)
    }

    private func language(_ code: String) -> Locale.Language {
        code.isEmpty ? Locale.Language(identifier: "en") : Locale.Language(identifier: code)
    }
}

/// A network's logo as its title (`NetworkLogo`): 48 tall closed and held
/// tall, 72 open wide (at most 360 wide), a logo in its own colours 64 in
/// that box; white unless it keeps its colours, a dark one without a
/// silhouette on a light chip.
private struct NetworkHeroLogo: View {
    let logo: Landing.Logo
    let name: String
    let wide: Bool

    var body: some View {
        let box: CGFloat = wide ? 72 : 48
        let height: CGFloat = wide && logo.keepColours ? 64 : box
        let width = min(height * max(logo.ratio, 0.5), wide ? 360 : 300)
        LogoMark(network: logo.src, name: name, alignment: .leading, size: CGSize(width: width, height: height))
            .kitFont(.display)
            .foregroundStyle(.white)
            .modifier(LogoInk(logo: logo))
            .frame(height: box, alignment: .bottomLeading)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: name))
            .accessibilityAddTraits(.isHeader)
    }
}

/// The web's `NetworkWordmark`: white (a silhouette), its own colours
/// (`keepColours`), or a dark logo on a light chip.
private struct LogoInk: ViewModifier {
    let logo: Landing.Logo

    func body(content: Content) -> some View {
        if logo.keepColours {
            content
        } else if logo.silhouette {
            content.modifier(Silhouette(on: true))
        } else {
            content
                .padding(4)
                .background(.white.opacity(0.92), in: .rect(cornerRadius: 6))
        }
    }
}

/// The web's `LandingCrumb`: "Discover", then the kind's index when it has
/// one, meta white/60. "Discover" goes back to Discover's first page; a
/// length's "Duration" to Discover's Duration section. On another tab's
/// stack the first reads "Back", to where the landing was opened from, and
/// "Duration" is words only.
private struct LandingCrumb: View {
    let crumb: String
    let target: LandingTarget?
    let hub: String

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            LandingBackCrumb()
            if !crumb.isEmpty {
                GlyphIcon(glyph: .chevronRight13, size: 13, textStyle: .footnote)
                    .accessibilityHidden(true)
                if let route = target.flatMap(DiscoverRoute.init) {
                    NavigationLink(value: route) {
                        Text(verbatim: crumb).frame(minHeight: 44).contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                } else if !hub.isEmpty, navigator?.onDiscover == true {
                    Button { navigator?.backToDiscover(section: hub) } label: {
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

/// The web's `LandingFacts`: each value in the numeral type over its
/// caption, 4 apart. Closed and held tall two to a row (24 across, 16
/// down); open wide one row, 48 apart, each as wide as its words.
private struct LandingFacts: View {
    let facts: [Landing.Fact]

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let layout = wide
            ? AnyLayout(HStackLayout(alignment: .top, spacing: 48))
            : AnyLayout(GridLayout(alignment: .topLeading, horizontalSpacing: 24, verticalSpacing: 16))
        layout {
            if wide {
                ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                    LandingFact(fact: fact)
                }
            } else {
                ForEach(Array(stride(from: 0, to: facts.count, by: 2)), id: \.self) { start in
                    GridRow(alignment: .top) {
                        ForEach(start..<min(start + 2, facts.count), id: \.self) { index in
                            LandingFact(fact: facts[index])
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
            }
        }
    }
}

private struct LandingFact: View {
    let fact: Landing.Fact

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(verbatim: fact.value)
                .kitFont(.numeral)
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
            Text(verbatim: fact.caption)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }
}

/// The web's `LandingChips`: open wide its heading (overline, white/60),
/// then the chips, each opening its landing.
private struct LandingChips: View {
    let heading: String
    let chips: [LandingChip]

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if !heading.isEmpty {
                Text(verbatim: heading.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityAddTraits(.isHeader)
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

/// A landing's and an index's first crumb: "Discover" on Discover's stack,
/// "Back" on another tab's (`DiscoverNavigator.back()`).
struct LandingBackCrumb: View {
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        Button { navigator?.back() } label: {
            Group {
                if navigator?.onDiscover ?? true {
                    Text(.tabDiscover)
                } else {
                    Text(.back)
                }
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}
