import Artwork
import Core
import SwiftUI

/// One fact in the hero's meta line, typed so the row chooses its icon and
/// knows which item may shorten by whole genre names when space is tight.
struct HeroFact: Equatable, Sendable {
    let kind: Series.MetaFact.Kind
    let text: String

    var glyph: Glyph? {
        switch kind {
        case .date: .calendar13
        case .seasons: .season13
        case .genres, .keyword: .tag13
        case .network: .tv16
        case .recommendation: .variantBurst13
        case .unknown: nil
        }
    }
}

/// The hero's meta row: facts on the leading edge, the age rating and
/// streaming service on the trailing edge (the web's `HeroMeta` +
/// `RatingAndProvider`). Uses the web's 12 pt gap on phones (`gap-3`) and
/// 16 pt open wide (`md:gap-4`), with a single minimum gap before the
/// trailing badges. When tight, genres shorten by whole genre names first
/// (e.g. "Crime, Drama, Mystery" → "Crime, Drama" → "Crime"), then whole
/// trailing facts drop (`MetaRow`'s `fit="drop"` rule) so a row never leaves
/// a one-letter stub or squeezes seasons. At accessibility text sizes the
/// facts wrap cleanly above the badges.
struct HeroMetaRow: View {
    let facts: [HeroFact]
    let rating: Series.ContentRating?
    let provider: Series.Provider?

    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    init(facts: [HeroFact], rating: Series.ContentRating?, provider: Series.Provider?) {
        self.facts = Array(facts.prefix(3))
        self.rating = rating
        self.provider = provider
    }

    init(series: Series, provider: Series.Provider? = nil) {
        self.init(
            facts: Self.facts(for: series),
            rating: series.contentRating,
            provider: provider ?? series.provider
        )
    }

    var body: some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                if !facts.isEmpty {
                    FlowLayout(spacing: gap, lineSpacing: Spacing.s4) {
                        ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                            MetaItem(text: fact.text, glyph: fact.glyph)
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
                if hasTrailing {
                    RatingAndProvider(rating: rating, provider: provider)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            let candidates = Self.variants(for: facts)
            ViewThatFits(in: .horizontal) {
                ForEach(Array(candidates.enumerated()), id: \.offset) { _, candidate in
                    row(candidate)
                }
                fallbackRow
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var gap: CGFloat {
        kitWide ? Spacing.metaGap : Spacing.s12
    }

    private var hasTrailing: Bool {
        rating != nil || provider != nil
    }

    private func row(_ items: [HeroFact]) -> some View {
        HStack(spacing: 0) {
            if !items.isEmpty {
                HStack(spacing: gap) {
                    ForEach(Array(items.enumerated()), id: \.offset) { _, fact in
                        MetaItem(text: fact.text, glyph: fact.glyph)
                            .fixedSize()
                    }
                }
                .accessibilityElement(children: .combine)
            }
            if hasTrailing {
                if !items.isEmpty {
                    if kitWide {
                        Spacer()
                            .frame(width: Spacing.s24)
                    } else {
                        Spacer(minLength: Spacing.s12)
                    }
                }
                RatingAndProvider(rating: rating, provider: provider)
            }
        }
    }

    /// Last resort when even the first fact plus the trailing badges exceeds
    /// the line: keep the badges whole and let the first fact tail-truncate.
    private var fallbackRow: some View {
        HStack(spacing: 0) {
            if let first = facts.first {
                MetaItem(text: first.text, glyph: first.glyph)
                    .accessibilityElement(children: .combine)
            }
            if hasTrailing {
                if facts.first != nil {
                    Spacer(minLength: gap)
                }
                RatingAndProvider(rating: rating, provider: provider)
            }
        }
    }

    static func facts(for series: Series) -> [HeroFact] {
        if let meta = series.meta {
            return Array(meta.prefix(3).map { HeroFact(kind: $0.kind, text: $0.text) })
        }
        let kinds: [Series.MetaFact.Kind] = [.date, .seasons, .genres]
        return Array(series.facts.prefix(3).enumerated().map { index, text in
            let kind = index < kinds.count ? kinds[index] : .unknown
            return HeroFact(kind: kind, text: text)
        })
    }

    /// Ordered candidates from fullest to tightest: first shorten a trailing
    /// comma-separated genre list by whole genre names, then drop whole facts
    /// from the end so no item is cut to a stub.
    static func variants(for facts: [HeroFact]) -> [[HeroFact]] {
        let full = Array(facts.prefix(3))
        guard !full.isEmpty else { return [[]] }

        var result: [[HeroFact]] = [full]

        if let lastIndex = full.indices.last, full[lastIndex].kind == .genres {
            let parts = full[lastIndex].text
                .split(separator: ", ", omittingEmptySubsequences: true)
                .map(String.init)
            if parts.count > 1 {
                for count in stride(from: parts.count - 1, through: 1, by: -1) {
                    var shortened = full
                    shortened[lastIndex] = HeroFact(kind: .genres, text: parts.prefix(count).joined(separator: ", "))
                    result.append(shortened)
                }
            }
        }

        if full.count > 1 {
            for count in stride(from: full.count - 1, through: 1, by: -1) {
                result.append(Array(full.prefix(count)))
            }
        }

        return result
    }
}

/// The age rating and the streaming service at the trailing edge of the meta
/// line (the web's `RatingAndProvider`; Guide · Components, Code chips): the
/// rating in its outlined 24 pt box (r6, 1 pt white/20, `caption` white/60,
/// tabular), the service's logo tile 24 pt (r6), 8 apart. Either is left out
/// without one; not links.
struct RatingAndProvider: View {
    let rating: Series.ContentRating?
    let provider: Series.Provider?

    var body: some View {
        HStack(spacing: Spacing.s8) {
            if let rating {
                Text(rating.value)
                    .kitFont(.meta, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .padding(.horizontal, Spacing.s6)
                    .frame(minWidth: 30, minHeight: 30)
                    .overlay { RoundedRectangle(cornerRadius: 6).strokeBorder(.white.opacity(0.6), lineWidth: 1) }
                    .opacity(0.65)
                    .accessibilityLabel(rating.label)
            }
            if let provider {
                LogoMark(url: provider.logo, slot: .icon) {
                    Color.white.opacity(0.1)
                }
                .frame(width: 30, height: 30)
                .clipShape(.rect(cornerRadius: 5))
                .opacity(provider.isDimmed ? 0.55 : 1)
                .saturation(provider.isDimmed ? 0.4 : 1)
                .accessibilityElement()
                .accessibilityLabel(provider.label)
            }
        }
        .fixedSize()
    }
}
