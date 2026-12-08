import Artwork
import Core
import SwiftUI

/// The picked place's series (the board's 334 × 172 `k-backdrop`, the web's
/// `PlaceDetail`): its backdrop under black/80 rising to clear at 60%, the
/// "Set in …" pill 12 in (the material pill), the place's other series'
/// arrows (32 pt glass circles, 8 apart, 8 in) top right, and at the foot,
/// 16 in, its title art over its facts, 8 apart. The tile opens the series;
/// the arrows stop at the first and last (no wrap), as the web's.
struct PlaceDetail: View {
    let place: Home.Toy.WhereSet.Place
    @Binding var step: Int

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        if !place.shows.isEmpty {
            let safeStep = min(max(0, step), place.shows.count - 1)
            let show = place.shows[safeStep]
            let route = SeriesRoute(id: show.id, source: "where-set", color: show.color)
            NavigationLink(value: route) {
                Picture(show.backdrop, .hero, slot: .still)
                    .background(Color(red: 20 / 255, green: 24 / 255, blue: 26 / 255))
                    .overlay {
                        LinearGradient(stops: [.init(color: .black.opacity(0.8), location: 0), .init(color: .black.opacity(0), location: 0.6)], startPoint: .bottom, endPoint: .top)
                    }
                    .overlay(alignment: .bottomLeading) {
                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            TitleArt(
                                logo: show.logo,
                                title: show.title,
                                variant: .card,
                                box: pose == .wide ? CGSize(width: 220, height: 56) : CGSize(width: 180, height: 44)
                            )
                            ShowFacts(tile: show)
                        }
                        .padding(pose == .wide ? Spacing.s20 : Spacing.s16)
                    }
                    .clipShape(.rect(cornerRadius: 12))
                    .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.1), lineWidth: 1))
                    .id(show.id)
                    .transition(.opacity)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
            .accessibilityLabel(Text(verbatim: place.links.flatMap { $0.indices.contains(safeStep) ? $0[safeStep].label : nil } ?? ToyWords.setIn(show.title, place: place.name)))
            .overlay(alignment: .topLeading) { chip }
            .overlay(alignment: .topTrailing) { arrows(safeStep: safeStep) }
        }
    }

    /// "Set in Baltimore" (the board's `k-lastpill`: 32 tall, white/5 on the
    /// material, caption 500 white/80 with the pin).
    private var chip: some View {
        HStack(spacing: Spacing.iconGap) {
            GlyphIcon(glyph: .pin16, textStyle: .footnote)
                .accessibilityHidden(true)
            Text(verbatim: place.chip)
                .kitFont(.caption, weight: .medium)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.8))
        // `k-lastpill`'s own 0 12 0 10, the icon side 2 tighter (off the scale).
        .padding(.leading, 10)
        .padding(.trailing, Spacing.s12)
        .frame(minHeight: Spacing.s32)
        .background {
            if reduceTransparency {
                Capsule().fill(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255))
            } else {
                Capsule().fill(.ultraThinMaterial)
            }
        }
        .padding(.top, Spacing.s12)
        .padding(.leading, Spacing.s12)
        // Leave room for the top-right arrows (`ARROWS_ROOM`) when multiple series exist.
        .padding(.trailing, place.shows.count > 1 ? 92 : Spacing.s12)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    @ViewBuilder private func arrows(safeStep: Int) -> some View {
        if place.shows.count > 1 {
            GlassEffectContainer(spacing: Spacing.s8) {
                HStack(spacing: Spacing.s8) {
                    arrow(.chevronLeft16, title: place.previous ?? ToyWords.previousSet(in: place.name), to: safeStep - 1)
                    arrow(.chevronRight16, title: place.next ?? ToyWords.nextSet(in: place.name), to: safeStep + 1)
                }
            }
            .padding(Spacing.s8)
        }
    }

    private func arrow(_ icon: Glyph, title: String, to target: Int) -> some View {
        let enabled = place.shows.indices.contains(target)
        return Button {
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.3)) { step = target }
        } label: {
            GlyphIcon(glyph: icon)
                .accessibilityHidden(true)
                .foregroundStyle(.white.opacity(0.8))
        }
        .buttonStyle(.glassCircle(Spacing.s32))
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.3)
        .accessibilityLabel(Text(title))
    }
}
