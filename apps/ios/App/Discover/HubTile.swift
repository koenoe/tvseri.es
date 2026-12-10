import Artwork
import Core
import SwiftUI

/// One of the hub's doors (the web's `HubTile` and `HubTileBody`): a
/// backdrop dimmed under the fade, a fan of three posters, or calm (the
/// section's mark open wide, the name alone on a phone), its name and line
/// in the foot. A network's name is its wordmark, drawn white. The whole
/// tile opens its landing or its kind's index; its height is its place's.
struct HubTile: View {
    /// The web's three sizes (`TILE_INSET`): a section's lead (2020s,
    /// Dystopia, United Kingdom), the mosaic's others, a row's narrower ones.
    enum Size {
        case big, small, compact
    }

    /// The fan's size: Network's shorter tiles take the shorter one; Duration
    /// keeps the phone's until 1024, so in every pose of the Duo.
    enum Deck {
        case regular, short, phone
    }

    let tile: Discover.Tile
    let size: Size
    var deck = Deck.regular
    /// A calm tile's mark: its section's, open wide only.
    let calmGlyph: Glyph

    var body: some View {
        if let route = DiscoverRoute(tile.target) {
            NavigationLink(value: route) { HubTileFace(tile: tile, size: size, deck: deck, calmGlyph: calmGlyph) }
                .buttonStyle(TileButton())
                .accessibilityLabel(Text(verbatim: tile.name))
                .accessibilityValue(Text(verbatim: tile.line))
        }
    }
}

/// The tile's look, also its loading ghost's frame.
struct HubTileFace: View {
    let tile: Discover.Tile
    let size: HubTile.Size
    var deck = HubTile.Deck.regular
    let calmGlyph: Glyph

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let radius = Self.radius(wide: wide)
        ZStack(alignment: .bottomLeading) {
            art(wide: wide)
            caption(wide: wide)
                .padding(Self.captionInsets(size, wide: wide))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(tile.drawnLook == .calm ? Color.white.opacity(0.04) : Self.base)
        .clipShape(.rect(cornerRadius: radius))
        // The picture's rim (`shadow-image-rim`).
        .overlay(RoundedRectangle(cornerRadius: radius).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        .contentShape(.rect(cornerRadius: radius))
    }

    @ViewBuilder private func art(wide: Bool) -> some View {
        switch tile.drawnLook {
        case .backdrop:
            Picture(tile.image, .hero, slot: size == .big ? .card : .still, focus: tile.focus.alignment)
                .saturation(0.8)
                .overlay { Color.black.opacity(0.45) }
                .overlay { Self.fade(wide: wide) }
        case .deck:
            ZStack(alignment: .top) {
                Color.clear
                HubTileDeck(posters: tile.posters, size: deckSize(wide: wide))
                    .padding(.top, deckTop(wide: wide))
            }
            .overlay { Self.fade(wide: wide) }
        case .calm, .unknown:
            ZStack(alignment: .topLeading) {
                Color.clear
                if wide {
                    GlyphIcon(glyph: calmGlyph, size: 24)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(20)
                        .accessibilityHidden(true)
                }
            }
            .overlay { Self.fade(wide: wide) }
        }
    }

    private func deckSize(wide: Bool) -> CGSize {
        guard wide else { return CGSize(width: 64, height: 96) }
        switch deck {
        case .regular: return CGSize(width: 88, height: 132)
        case .short: return CGSize(width: 72, height: 108)
        case .phone: return CGSize(width: 64, height: 96)
        }
    }

    private func deckTop(wide: Bool) -> CGFloat {
        guard wide else { return 12 }
        switch deck {
        case .regular: return 16
        case .short, .phone: return 12
        }
    }

    private func caption(wide: Bool) -> some View {
        VStack(alignment: .leading, spacing: Spacing.iconGap) {
            name(wide: wide)
            if !tile.line.isEmpty {
                // A phone's line has no icon (`max-md:[&_svg]:hidden`).
                HStack(spacing: Spacing.iconGap) {
                    if wide, let glyph = tile.lineIcon.glyph {
                        GlyphIcon(glyph: glyph, size: 12, textStyle: .caption)
                            .accessibilityHidden(true)
                    }
                    Text(verbatim: tile.line)
                        .kitFont(.caption)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private func name(wide: Bool) -> some View {
        let token = Self.nameToken(size, wide: wide)
        if let wordmark = tile.wordmark {
            let height = Self.wordmarkHeight(size, wide: wide)
            LogoMark(network: wordmark.src, name: tile.name, alignment: .leading, size: CGSize(width: height * min(wordmark.ratio, 6), height: height))
                .kitFont(token, weight: .semibold)
                .lineLimit(1)
                // White on art, as the web's `NetworkWordmark`.
                .modifier(Silhouette(on: true))
        } else {
            Text(verbatim: tile.name)
                .kitFont(token, weight: .semibold)
                .lineLimit(size == .big ? 1 : 2)
        }
    }

    /// `NAME`: big title2 → title1, compact body → title3, small body → title2.
    static func nameToken(_ size: HubTile.Size, wide: Bool) -> KitFont {
        switch size {
        case .big: wide ? .title1 : .title2
        case .compact: wide ? .title3 : .body
        case .small: wide ? .title2 : .body
        }
    }

    /// `1.3cap` of the name; a compact tile's 23 open wide.
    static func wordmarkHeight(_ size: HubTile.Size, wide: Bool) -> CGFloat {
        switch size {
        case .big: wide ? 30 : 19
        case .compact: wide ? 23 : 15
        case .small: wide ? 23 : 15
        }
    }

    /// `TILE_INSET[size].caption`: 12 across and 10 under on a phone.
    static func captionInsets(_ size: HubTile.Size, wide: Bool) -> EdgeInsets {
        guard wide else { return EdgeInsets(top: 12, leading: 12, bottom: 10, trailing: 12) }
        switch size {
        case .big: return EdgeInsets(top: 32, leading: 32, bottom: 30, trailing: 32)
        case .small: return EdgeInsets(top: 20, leading: 20, bottom: 18, trailing: 20)
        case .compact: return EdgeInsets(top: 16, leading: 16, bottom: 14, trailing: 16)
        }
    }

    /// 12 on a phone, 14 from 768.
    static func radius(wide: Bool) -> CGFloat { wide ? 14 : 12 }

    static let base = Color(.sRGB, red: 0x23 / 255, green: 0x2A / 255, blue: 0x2B / 255)

    /// The web's fade: the page's ink at 90% at the foot, gone by 65% up (60
    /// from 768).
    static func fade(wide: Bool) -> LinearGradient {
        let ink = Color(.sRGB, red: 18 / 255, green: 22 / 255, blue: 23 / 255)
        return LinearGradient(
            stops: [.init(color: ink.opacity(0.9), location: 0), .init(color: ink.opacity(0), location: wide ? 0.6 : 0.65)],
            startPoint: .bottom,
            endPoint: .top
        )
    }
}

/// A deck tile's three posters (the web's `TileDeck`): the third in front,
/// the first two behind it to either side, turned 9° and at 86%.
private struct HubTileDeck: View {
    let posters: [String]
    let size: CGSize

    @Environment(\.pose) private var pose

    var body: some View {
        let radius: CGFloat = pose == .wide ? 8 : 6
        ZStack {
            ForEach(Array(posters.prefix(3).enumerated()), id: \.offset) { index, poster in
                let back = index < 2
                let side: CGFloat = index == 0 ? -1 : 1
                Picture(poster, .poster, radius: radius)
                    .frame(width: size.width, height: size.height)
                    .clipShape(.rect(cornerRadius: radius))
                    .overlay(RoundedRectangle(cornerRadius: radius).strokeBorder(.white.opacity(0.1), lineWidth: 1))
                    .shadow(color: .black.opacity(0.85), radius: 15, y: 18)
                    .scaleEffect(back ? 0.86 : 1)
                    .rotationEffect(.degrees(back ? side * 9 : 0))
                    .offset(x: back ? side * size.width * 0.46 : 0)
                    .opacity(back ? 0.75 : 1)
            }
        }
        .frame(width: size.width, height: size.height)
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

/// A dark logo on the dark page drawn white (the web's `silhouette`).
struct Silhouette: ViewModifier {
    let on: Bool

    func body(content: Content) -> some View {
        if on {
            content
                .colorMultiply(.black)
                .colorInvert()
        } else {
            content
        }
    }
}
