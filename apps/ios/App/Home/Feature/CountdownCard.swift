import Artwork
import Core
import SwiftUI

/// Next big premiere (no board frame; the web's `Countdown`, in the kit's
/// tokens): one tall card (440, 400 open wide, r16) on the premiere's
/// backdrop under a fade in its shade, the label top left and, for several
/// premieres, the page control opposite it (`FeatureOverline`, as Did you
/// know's), switching with a crossfade or horizontal swipe; the words
/// (`CountdownBody`, whose title opens the series) bottom left. One premiere
/// puts "Open …" at the foot: bottom right open wide, in its own row under the
/// words otherwise.
struct CountdownCard: View {
    let label: String
    let items: [Home.Tile]
    /// The answer's words per item, in `items`' order.
    var links: [Home.Feature.Countdown.Link]?

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The app's day (`DayClock`), so the words move on at UTC midnight.
    @Environment(\.today) private var today
    @State private var shown = 0

    static let source = "feature-countdown"

    var body: some View {
        let drawn = items.filter { !$0.backdrop.isEmpty }
        if !drawn.isEmpty {
            let index = min(max(shown, 0), drawn.count - 1)
            let premiere = drawn[index]
            ZStack(alignment: .bottomLeading) {
                backdrops(drawn, index: index)
                CountdownBody(premiere: premiere, now: today, source: Self.source)
                    .id(premiere.id)
                    .transition(.opacity)
                    .padding(.horizontal, inset)
                    // Room for the foot's row under the words below wide (kept with
                    // several premieres too: the words never move with the count).
                    .padding(.bottom, pose == .wide ? Spacing.s32 : Spacing.s24 + Spacing.s48)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(
                minHeight: pose == .wide ? 400 : 440,
                maxHeight: typeSize.isAccessibilitySize ? nil : (pose == .wide ? 400 : 440)
            )
            .overlay(alignment: .topLeading) {
                FeatureOverline(
                    title: label,
                    glyph: Home.Feature.Kind.countdown.labelGlyph,
                    color: .white.opacity(0.8),
                    count: drawn.count,
                    page: Binding { index } set: { shown = $0 }
                )
                .padding(.horizontal, inset)
                .padding(.top, pose == .wide ? Spacing.s32 : Spacing.s24)
            }
            .overlay(alignment: pose == .wide ? .bottomTrailing : .bottomLeading) {
                if drawn.count == 1 {
                    FeatureOpenButton(show: premiere, source: Self.source, words: open(premiere))
                        .padding(.horizontal, pose == .wide ? Spacing.s32 : inset)
                        .padding(.bottom, pose == .wide ? Spacing.s32 : Spacing.s20)
                }
            }
            .background(Color(.groundDeep))
            .clipShape(.rect(cornerRadius: 16))
            .simultaneousGesture(swipeGesture(count: drawn.count))
            .animation(reduceMotion ? nil : .easeInOut(duration: 0.3), value: index)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: label))
            .padding(.horizontal, Spacing.page)
        }
    }

    private func swipeGesture(count: Int) -> some Gesture {
        DragGesture(minimumDistance: 24)
            .onEnded { value in
                guard count > 1 else { return }
                let dx = value.translation.width
                let dy = value.translation.height
                guard abs(dx) >= 40, abs(dx) > abs(dy) * 1.2 else { return }
                let delta = dx < 0 ? 1 : -1
                shown = (shown + delta + count) % count
            }
    }

    /// The web's 20 in on a phone, 40 from md.
    private var inset: CGFloat {
        pose == .closed ? Spacing.s20 : Spacing.s40
    }

    private func backdrops(_ drawn: [Home.Tile], index current: Int) -> some View {
        ZStack {
            ForEach(Array(drawn.enumerated()), id: \.offset) { index, premiere in
                let shade = Color(ink: premiere.color).mix(with: .black, by: 0.5)
                Picture(premiere.backdrop, .hero, slot: .hero)
                    .overlay {
                        LinearGradient(
                            stops: [
                                .init(color: shade.opacity(0.98), location: 0),
                                .init(color: shade.opacity(0.72), location: 0.52),
                                .init(color: shade.opacity(0), location: 0.84),
                            ],
                            startPoint: .bottom,
                            endPoint: .top
                        )
                    }
                    .opacity(index == current ? 1 : 0)
            }
        }
    }

    private func open(_ premiere: Home.Tile) -> String? {
        guard let links, let index = items.firstIndex(where: { $0.id == premiere.id }), links.indices.contains(index) else { return nil }
        return links[index].open
    }
}
