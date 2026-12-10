import Artwork
import Core
import SwiftUI

/// One of Discover's tiles (the board's `.lt`, the web's `HubTile`): a
/// backdrop dimmed under a fade, a deck of three posters, or calm (the
/// lens's mark alone), its name in the foot with its line under it. A
/// network's name is its logo, drawn white. The whole tile opens its
/// landing or its kind's index.
struct DiscoverTile: View {
    let tile: Discover.Tile
    /// The grid's first tile: full width, its name a size up.
    var lead = false
    let height: CGFloat
    /// A calm tile's mark: its lens's.
    let calmGlyph: Glyph

    var body: some View {
        if let route = DiscoverRoute(tile.target) {
            NavigationLink(value: route) { face }
                .buttonStyle(TileButton())
                .accessibilityLabel(Text(verbatim: tile.name))
                .accessibilityValue(Text(verbatim: tile.line))
        }
    }

    private var face: some View {
        ZStack(alignment: .bottomLeading) {
            art
            caption
                .padding(.horizontal, Self.inset)
                .padding(.bottom, Spacing.s12)
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .background(Self.base)
        .clipShape(.rect(cornerRadius: 12))
        // The picture rim (`k-backdrop::after`): 1 pt white/10.
        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        .contentShape(.rect(cornerRadius: 12))
    }

    @ViewBuilder private var art: some View {
        switch tile.drawnLook {
        case .backdrop:
            Picture(tile.image, .hero, slot: lead ? .card : .still, focus: tile.focus.alignment)
                .saturation(0.8)
                .overlay { Color.black.opacity(0.45) }
                .overlay { Self.fade }
        case .deck:
            DiscoverDeck(posters: tile.posters, height: height - 2 * Spacing.s12)
                .padding(Spacing.s12)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
                .overlay { Self.fade }
        case .calm, .unknown:
            Color.white.opacity(0.04)
                .overlay(alignment: .topLeading) {
                    GlyphIcon(glyph: calmGlyph)
                        .foregroundStyle(.white.opacity(0.4))
                        .padding(Self.inset)
                        .accessibilityHidden(true)
                }
        }
    }

    private func wordmarkSize(_ wordmark: Wordmark) -> CGSize {
        let height: CGFloat = lead ? 28 : 22
        return CGSize(width: height * min(wordmark.ratio, 5), height: height)
    }

    private var caption: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            if let wordmark = tile.wordmark {
                LogoMark(network: wordmark.src, name: tile.name, alignment: .leading, size: wordmarkSize(wordmark))
                    .kitFont(lead ? .title2 : .title3)
                    .lineLimit(1)
                    // White on art, as the web's `NetworkWordmark`.
                    .modifier(Silhouette(on: true))
            } else {
                Text(verbatim: tile.name)
                    .kitFont(lead ? .title2 : .title3)
                    .lineLimit(1)
            }
            if !tile.line.isEmpty {
                HStack(spacing: Spacing.s4) {
                    if let glyph = tile.lineIcon.glyph {
                        GlyphIcon(glyph: glyph, size: 12, textStyle: .caption)
                            .accessibilityHidden(true)
                    }
                    Text(verbatim: tile.line)
                        .kitFont(.caption)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.8))
            }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// The board's caption inset (`.lt .cap`, 14 across).
    static let inset: CGFloat = 14
    static let base = Color(.sRGB, red: 0x23 / 255, green: 0x2A / 255, blue: 0x2B / 255)
    /// The board's fade: the page's ink at 90% at the foot, gone by 65% up.
    static let fade = LinearGradient(
        stops: [
            .init(color: Color(.sRGB, red: 18 / 255, green: 22 / 255, blue: 23 / 255, opacity: 0.9), location: 0),
            .init(color: Color(.sRGB, red: 18 / 255, green: 22 / 255, blue: 23 / 255, opacity: 0), location: 0.65),
        ],
        startPoint: .bottom,
        endPoint: .top
    )
}

/// A deck tile's three posters, fanned from the right, the first on top.
private struct DiscoverDeck: View {
    let posters: [String]
    let height: CGFloat

    var body: some View {
        let width = height * 2 / 3
        ZStack(alignment: .trailing) {
            ForEach(Array(posters.prefix(3).enumerated().reversed()), id: \.offset) { index, poster in
                Picture(poster, .poster, radius: 8)
                    .frame(width: width, height: height)
                    .offset(x: -CGFloat(index) * width * 0.45)
                    .rotationEffect(.degrees(Double(index) * -4), anchor: .bottom)
            }
        }
        .accessibilityHidden(true)
    }
}

extension Discover.Tile.Focus {
    /// The web's `object-position` as the nearest of the nine alignments a
    /// filled picture keeps in frame.
    var alignment: Alignment {
        let point = clamped
        let horizontal: HorizontalAlignment = point.x < 1 / 3 ? .leading : point.x > 2 / 3 ? .trailing : .center
        let vertical: VerticalAlignment = point.y < 1 / 3 ? .top : point.y > 2 / 3 ? .bottom : .center
        return Alignment(horizontal: horizontal, vertical: vertical)
    }
}
