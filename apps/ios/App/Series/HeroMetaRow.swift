import Artwork
import Core
import SwiftUI

/// One fact in the hero's meta line: the icon the server names, and its
/// kind, so the row knows which item may shorten by whole genre names when
/// space is tight. The genres carry their links (`Series.genres`): each
/// opens its genre's landing, as the web's `HeroMeta`.
struct HeroFact: Equatable, Sendable {
    let kind: Series.MetaFact.Kind
    let icon: AppIcon
    let text: String
    /// The fact's words one by one with their landings; [] for plain words.
    var links: [LandingLink] = []

    var glyph: Glyph? { icon.glyph }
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
                            HeroFactItem(fact: fact)
                        }
                    }
                    .accessibilityElement(children: Self.links(in: facts) ? .contain : .combine)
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
                        HeroFactItem(fact: fact)
                            .fixedSize()
                    }
                }
                .accessibilityElement(children: Self.links(in: items) ? .contain : .combine)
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

    /// The answer's facts, the genres with their links when the answer has
    /// them (an answer from before the links keeps plain words).
    static func facts(for series: Series) -> [HeroFact] {
        series.meta.prefix(3).map { fact in
            HeroFact(
                kind: fact.kind,
                icon: fact.icon,
                text: fact.text,
                links: fact.kind == .genres ? series.genres : []
            )
        }
    }

    /// Whether a row holds links: then each is its own VoiceOver button,
    /// not merged into one reading of the line.
    static func links(in facts: [HeroFact]) -> Bool {
        facts.contains { fact in fact.links.contains { $0.target != nil } }
    }

    /// Ordered candidates from fullest to tightest: first shorten a trailing
    /// comma-separated genre list by whole genre names, then drop whole facts
    /// from the end so no item is cut to a stub.
    static func variants(for facts: [HeroFact]) -> [[HeroFact]] {
        let full = Array(facts.prefix(3))
        guard !full.isEmpty else { return [[]] }

        var result: [[HeroFact]] = [full]

        if let lastIndex = full.indices.last, full[lastIndex].kind == .genres {
            let genres = full[lastIndex]
            let parts = genres.links.isEmpty
                ? genres.text.split(separator: ", ", omittingEmptySubsequences: true).map(String.init)
                : genres.links.map(\.text)
            if parts.count > 1 {
                for count in stride(from: parts.count - 1, through: 1, by: -1) {
                    var shortened = full
                    shortened[lastIndex] = HeroFact(
                        kind: .genres,
                        icon: genres.icon,
                        text: parts.prefix(count).joined(separator: ", "),
                        links: Array(genres.links.prefix(count))
                    )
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

/// One fact of the hero's meta line: `MetaItem`, or for the genres with
/// links the same glyph and words, each genre opening its landing. The
/// links reach 17 up and 7 down (the web's `GENRE_LINK`): the progress
/// line's own target starts just under the row.
private struct HeroFactItem: View {
    let fact: HeroFact

    var body: some View {
        if fact.links.contains(where: { $0.target != nil }) {
            HStack(spacing: Spacing.iconGap) {
                if let glyph = fact.glyph {
                    GlyphIcon(glyph: glyph, size: 13, textStyle: .footnote, weight: .regular)
                        .accessibilityHidden(true)
                }
                LinkedWords(parts: fact.links, token: .meta, style: .inlineLink(top: 17, bottom: 7))
            }
            .foregroundStyle(.white.opacity(0.6))
        } else {
            MetaItem(text: fact.text, glyph: fact.glyph)
        }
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
