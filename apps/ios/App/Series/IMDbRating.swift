import Core
import SwiftUI

/// ★ 7.9 / 10 with the votes under it — or ☆ – / 10 + "No rating" when the
/// series has an IMDb page without a rating yet — at the web hero's sizes
/// (`ImdbRating.tsx`): closed and held tall the star's 26 pt box, the value
/// 24 semibold on a 24 line, at least 72 wide; open wide a 28 pt box, 28 on a
/// 26 line, at least 80 wide. "/ 10" 15/16 pt at white/60 4 after the value,
/// the votes (or "No rating") 13 pt at white/60 2 under it, star 12 before
/// them. Links to IMDb when a URL is present.
struct IMDbRating: View {
    let imdb: Series.IMDb

    @Environment(\.kitWide) private var wide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility
    @ScaledMetric(relativeTo: .title3) private var scale: CGFloat = 1

    var body: some View {
        if let url = imdb.url.flatMap(URL.init(string:)) {
            Link(destination: url) {
                badge
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(accessibilityLabel)
            .accessibilityAddTraits(.isLink)
        } else {
            badge
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(accessibilityLabel)
        }
    }

    private var badge: some View {
        let star: CGFloat = wide ? 28 : 26
        let valueSize: CGFloat = wide ? 28 : 24
        let valueLineHeight: CGFloat = wide ? 26 : 24
        let outOfTenSize: CGFloat = wide ? 16 : 15
        let isRated = imdb.rating != nil
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let valueFont = KitFont.uiFont(
            face: .inter,
            size: valueSize,
            weight: .semibold,
            textStyle: .title2,
            typeSize: typeSize,
            legibility: legibility
        )
        let scaledLineHeight = UIFontMetrics(forTextStyle: .title2)
            .scaledValue(for: valueLineHeight, compatibleWith: traits)
        let leading = scaledLineHeight - valueFont.lineHeight
        let outOfTenFont = KitFont.uiFont(
            face: .inter,
            size: outOfTenSize,
            weight: .regular,
            textStyle: .subheadline,
            typeSize: typeSize,
            legibility: legibility
        )
        return HStack(alignment: .center, spacing: Spacing.s12) {
            starView(size: star * scale, rated: isRated)
                .frame(width: star * scale, height: star * scale)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                    Text(imdb.rating?.value ?? "–")
                        .font(Font(valueFont))
                        .padding(.vertical, leading / 2)
                        .monospacedDigit()
                        .foregroundStyle(isRated ? .white : .white.opacity(0.6))
                    Text(.imdbOutOfTen)
                        .font(Font(outOfTenFont))
                        .foregroundStyle(.white.opacity(0.6))
                }
                .frame(minWidth: (wide ? 80 : 72) * scale, alignment: .leading)
                if let rating = imdb.rating {
                    if !rating.votes.isEmpty {
                        Text(rating.votes)
                            .kitFont(.meta, lineHeight: 13)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                    }
                } else {
                    Text(.imdbNoRating)
                        .kitFont(.meta, lineHeight: 13)
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
        }
        .fixedSize()
    }

    /// The rated badge's height, its votes under the value, each line as
    /// `Text` lays it out (rounded up to the pixel): for a ghost's box or a
    /// sheet's estimate before the series lands.
    static func ratedHeight(wide: Bool, typeSize: DynamicTypeSize, displayScale: CGFloat) -> CGFloat {
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let pixel = max(1, displayScale)
        func laidOut(_ face: CGFloat, box: CGFloat) -> CGFloat {
            box - face + (face * pixel).rounded(.up) / pixel
        }
        let valueFace = KitFont.uiFont(face: .inter, size: wide ? 28 : 24, weight: .semibold, textStyle: .title2, typeSize: typeSize, legibility: nil).lineHeight
        let value = laidOut(valueFace, box: UIFontMetrics(forTextStyle: .title2).scaledValue(for: wide ? 26 : 24, compatibleWith: traits))
        let metaSpec = KitFont.meta.spec(wide: wide)
        let votesFace = KitFont.uiFont(face: metaSpec.face, size: metaSpec.size, weight: metaSpec.weight, textStyle: metaSpec.textStyle, typeSize: typeSize, legibility: nil).lineHeight
        let votes = laidOut(votesFace, box: KitFont.meta.lineBox(wide: wide, lineHeight: 13, typeSize: typeSize))
        let star = UIFontMetrics(forTextStyle: .title3).scaledValue(for: wide ? 28 : 26, compatibleWith: traits)
        return max(star, value + Spacing.s2 + votes)
    }

    @ViewBuilder private func starView(size: CGFloat, rated: Bool) -> some View {
        if rated {
            GlyphIcon(glyph: .star13, fitting: Glyph.star13.drawn(at: size))
                .foregroundStyle(.ghostless(.star))
        } else {
            GlyphIcon(systemName: "star", fitting: Glyph.star13.drawn(at: size))
                .foregroundStyle(.white.opacity(0.4))
        }
    }

    private var accessibilityLabel: Text {
        guard let rating = imdb.rating else {
            return Text(.imdbNoRatingLabel)
        }
        if rating.votes.isEmpty {
            return Text(.imdbRatingNoVotesLabel(rating.value))
        }
        return Text(.imdbRatingLabel(rating.value, rating.votes))
    }
}
