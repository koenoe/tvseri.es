import Artwork
import Core
import SwiftUI

/// A tile of the wall (the web's `EpisodeTile` and `UpcomingTile`; Guide ·
/// Components, Episode tile; Show boards, The wall): the 16:9 still meeting
/// the tile's top, then 16 in, 8 apart: the code and title on one line, two
/// lines of overview, the date and length. An upcoming tile dims its still
/// (the web's brightness 45%, grayscale 60%), says when in pink and keeps
/// only the length. Beside another tile it takes the row's height
/// (`maxHeight: .infinity`); the big episode number sits low on the right,
/// cut by the edge.
struct EpisodeTileView: View {
    let episode: EpisodeTile
    /// The series' backdrop, for an episode without a still.
    var standIn = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Picture(episode.still, .still, standIn: standIn, slot: .still)
                .saturation(upcoming ? 0.4 : 1)
                .colorMultiply(upcoming ? Color(white: 0.45) : .white)
                .overlay {
                    if !upcoming {
                        StillFade()
                    }
                }
                .clipShape(UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12))
                .stillAnchor()
            VStack(alignment: .leading, spacing: Spacing.s8) {
                if upcoming {
                    Countdown(airDate: episode.airDate)
                }
                // The web's `TileTitle`: body 600 (16 / 28) on a wall tile.
                EpisodeTitle(code: episode.shortCode, title: episode.title, token: .body, weight: .semibold)
                if !upcoming, !episode.description.isEmpty {
                    Text(episode.description)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                }
                if upcoming {
                    EpisodeMeta(date: "", runtime: episode.runtime)
                } else {
                    EpisodeMeta(date: episode.airDateText, runtime: episode.runtime)
                }
            }
            .padding(Spacing.cardPad)
        }
        .tileSurface(number: upcoming ? nil : episode.episodeNumber)
        .accessibilityElement(children: .combine)
    }

    private var upcoming: Bool {
        episode.mark == .unaired
    }
}

/// "Fri · in 7 days" in pink-light, 13 pt semibold on an 18 line, with the
/// calendar icon (the web's `UpcomingTile`).
private struct Countdown: View {
    let airDate: String
    @Environment(\.today) private var today

    var body: some View {
        MetaItem(
            text: RelativeDate.countdown(airDate: airDate, now: today),
            glyph: .calendar13,
            color: .pinkLight,
            weight: .semibold,
            lineHeight: 18
        )
    }
}

/// "E02  Blind Rooster" on one line: the code white/60, the title white, 8
/// apart, the title giving way with an ellipsis. `tileTitle` (14 semibold)
/// in the compact rows, as the web's `WallCompact`; a wall tile passes its
/// larger type.
struct EpisodeTitle: View {
    let code: String
    let title: String
    var token: KitFont = .tileTitle
    var weight: Font.Weight? = nil

    var body: some View {
        HStack(spacing: Spacing.s8) {
            Text(code)
                .foregroundStyle(.white.opacity(0.6))
                .layoutPriority(1)
            Text(title)
                .foregroundStyle(.white)
        }
        .kitFont(token, weight: weight)
        .lineLimit(1)
    }
}

/// An episode's air date and length, each with its icon, 16 apart.
struct EpisodeMeta: View {
    let date: String
    let runtime: String

    var body: some View {
        HStack(spacing: Spacing.metaGap) {
            if !date.isEmpty { MetaItem(text: date, glyph: .calendar13) }
            if !runtime.isEmpty { MetaItem(text: runtime, glyph: .clock13) }
        }
    }
}

extension View {
    /// The wall's tile surface (the web's `TILE`): white/5, r12, the row's
    /// height when it shares one, and the faded episode number (`FadedNumber`:
    /// 120 pt closed and held tall, 200 open wide, 7.5%, cut by the edge).
    func tileSurface(number: Int?) -> some View {
        modifier(TileSurface(number: number))
    }

    /// Marks the still, so the wall can put the EyePill on its foot.
    func stillAnchor() -> some View {
        anchorPreference(key: StillBoundsKey.self, value: .bounds) { $0 }
    }
}

private struct TileSurface: ViewModifier {
    let number: Int?

    @Environment(\.pose) private var pose

    func body(content: Content) -> some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(alignment: .bottomTrailing) {
                if let number {
                    Watermark(number: number, wide: pose == .wide)
                }
            }
            .background(.white.opacity(0.05))
            .clipShape(.rect(cornerRadius: 12))
    }
}

/// The web's `StillFade` (bottom 40% black/60 → transparent) behind `EyePill`
/// so the pill stays legible over bright stills.
struct StillFade: View {
    var body: some View {
        LinearGradient(
            stops: [
                .init(color: .black.opacity(0.6), location: 0),
                .init(color: .black.opacity(0), location: 0.4),
            ],
            startPoint: .bottom,
            endPoint: .top
        )
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// The decorative episode number (DESIGN.md `watermark`): Inter 700 at a
/// fixed size, white at 7.5%, shifted by the font's exact descender plus a
/// slight bleed so the bottom of the digits sits flush into the tile's bottom
/// edge (matching web's `FadedNumber` with `line-height: 1`), never read out.
private struct Watermark: View {
    let number: Int
    let wide: Bool

    var body: some View {
        let size: CGFloat = wide ? 200 : 120
        let uiFont = KitFont.uiFont(
            face: .inter,
            size: size,
            weight: .bold,
            textStyle: nil,
            typeSize: .large,
            legibility: nil
        )
        let descender = abs(uiFont.descender)
        Text(verbatim: "\(number)")
            .font(Font(uiFont))
            .foregroundStyle(.white.opacity(0.075))
            .lineLimit(1)
            .fixedSize()
            .offset(x: wide ? 12 : 8, y: descender + (wide ? 10 : 6))
            .accessibilityHidden(true)
            .allowsHitTesting(false)
    }
}

/// The still's frame in the tile, for the EyePill.
struct StillBoundsKey: PreferenceKey {
    static var defaultValue: Anchor<CGRect>? { nil }

    static func reduce(value: inout Anchor<CGRect>?, nextValue: () -> Anchor<CGRect>?) {
        value = value ?? nextValue()
    }
}
