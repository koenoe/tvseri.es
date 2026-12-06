import Artwork
import Core
import SwiftUI

/// Next big premiere (no board frame; the web's `Countdown`, in the kit's
/// tokens): one tall card (440, 400 open wide, r16) on the premiere's
/// backdrop under a fade in its shade, the label top left, the words
/// (`CountdownBody`) bottom left; one premiere puts "Open …" at the foot,
/// several put the page control there, switching with a crossfade. The foot
/// sits bottom right open wide, in its own row under the words otherwise.
struct CountdownCard: View {
    let label: String
    let items: [Home.Tile]
    /// The answer's words per item, in `items`' order.
    var links: [Home.Feature.Countdown.Link]?

    @Environment(\.pose) private var pose
    @State private var shown = 0

    static let source = "feature-countdown"

    var body: some View {
        let drawn = items.filter { !$0.backdrop.isEmpty }
        if drawn.indices.contains(shown) {
            let premiere = drawn[shown]
            ZStack(alignment: .bottomLeading) {
                backdrops(drawn)
                CountdownBody(premiere: premiere, now: .now)
                    .id(premiere.id)
                    .transition(.opacity)
                    .padding(.horizontal, inset)
                    // Room for the foot's row under the words below wide.
                    .padding(.bottom, pose == .wide ? Spacing.s32 : Spacing.s24 + Spacing.s48)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: pose == .wide ? 400 : 440)
            .overlay(alignment: .topLeading) {
                FeatureLabel(title: label, glyph: Home.Feature.Kind.countdown.labelGlyph)
                    .padding(.horizontal, inset)
                    .padding(.top, pose == .wide ? Spacing.s32 : Spacing.s24)
            }
            .overlay(alignment: pose == .wide ? .bottomTrailing : .bottomLeading) {
                foot(drawn, premiere: premiere)
                    .padding(.horizontal, pose == .wide ? Spacing.s32 : inset)
                    .padding(.bottom, pose == .wide ? Spacing.s32 : Spacing.s20)
            }
            .background(Color(.groundDeep))
            .clipShape(.rect(cornerRadius: 16))
            .animation(.easeInOut(duration: 0.3), value: shown)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: label))
            .padding(.horizontal, Spacing.page)
        }
    }

    /// The web's 20 in on a phone, 40 from md.
    private var inset: CGFloat {
        pose == .closed ? Spacing.s20 : Spacing.s40
    }

    private func backdrops(_ drawn: [Home.Tile]) -> some View {
        ZStack {
            ForEach(Array(drawn.enumerated()), id: \.offset) { index, premiere in
                let shade = Color(ink: premiere.color).mix(with: .black, by: 0.5)
                Picture(premiere.backdrop, .hero, slot: .hero)
                    .overlay {
                        LinearGradient(
                            stops: [
                                .init(color: shade.opacity(0.96), location: 0),
                                .init(color: shade.opacity(0.6), location: 0.45),
                                .init(color: shade.opacity(0), location: 0.8),
                            ],
                            startPoint: .bottom,
                            endPoint: .top
                        )
                    }
                    .opacity(index == shown ? 1 : 0)
            }
        }
    }

    private func open(_ premiere: Home.Tile) -> String? {
        guard let links, let index = items.firstIndex(where: { $0.id == premiere.id }), links.indices.contains(index) else { return nil }
        return links[index].open
    }

    @ViewBuilder private func foot(_ drawn: [Home.Tile], premiere: Home.Tile) -> some View {
        if drawn.count == 1 {
            FeatureOpenButton(show: premiere, source: Self.source, words: open(premiere))
        } else {
            PageControl(count: drawn.count, page: Binding { shown } set: { shown = $0 })
        }
    }
}
