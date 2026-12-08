import Artwork
import Core
import SwiftUI

/// Did you know (the board's "9 · Feature · Did you know", the web's
/// `FactDeck`): the facts stacked in one card (black/22, r16), one shown,
/// crossfading over 0.5 s; the page control picks one (bottom right open
/// wide, 24 from the edges; under the words closed and held tall), as does a
/// sideways swipe, stopping at the ends. Every fact keeps the card's height,
/// the tallest one's (340 open wide), so a pick never moves the page.
/// VoiceOver hears the new fact's sentence.
struct DidYouKnowCard: View {
    let label: String
    let facts: [Home.Feature.DidYouKnow.Fact]

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = 0
    @State private var dotsHeight: CGFloat = 26

    var body: some View {
        if !facts.isEmpty {
            let activeIndex = min(max(0, shown), facts.count - 1)
            let room = facts.count > 1 && pose != .wide ? dotsHeight + Spacing.s12 : 0
            VStack(alignment: .leading, spacing: Spacing.s8) {
                FeatureLabel(title: label, glyph: Home.Feature.Kind.didYouKnow.labelGlyph)
                    .padding(.horizontal, Spacing.s24)
                    .padding(.top, Spacing.s20)

                ZStack(alignment: .topLeading) {
                    ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                        FactSlide(fact: fact, dotsRoom: room)
                            .opacity(index == activeIndex ? 1 : 0)
                            .allowsHitTesting(index == activeIndex)
                            .accessibilityHidden(index != activeIndex)
                    }
                }
            }
            // Every fact as tall as the tallest (DESIGN.md, side-by-side
            // columns); open wide the card's own 340 (grows under AX sizes).
            .fixedSize(horizontal: false, vertical: pose != .wide || typeSize.isAccessibilitySize)
            .frame(
                minHeight: pose == .wide ? Self.wideHeight : nil,
                maxHeight: (pose == .wide && !typeSize.isAccessibilitySize) ? Self.wideHeight : nil
            )
            .frame(maxWidth: .infinity)
            .background { pictures(activeIndex: activeIndex) }
            .overlay(alignment: pose == .wide ? .bottomTrailing : .bottomLeading) { dots }
            .background(.black.opacity(0.22))
            .clipShape(.rect(cornerRadius: 16))
            .animation(reduceMotion ? nil : .easeInOut(duration: 0.5), value: activeIndex)
            .sensoryFeedback(.selection, trigger: shown)
            .simultaneousGesture(swipe)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(verbatim: label))
            .padding(.horizontal, Spacing.page)
        }
    }

    private static let wideHeight: CGFloat = 340

    /// The shown fact's backdrop with directional gradient fade so text reads
    /// crisply on the leading side while the still emerges on the right.
    private func pictures(activeIndex: Int) -> some View {
        ZStack {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                Picture(fact.show.backdrop, .hero, slot: .card)
                    .opacity(index == activeIndex ? 0.35 : 0)
            }
        }
        .mask {
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.18), location: 0),
                    .init(color: .black.opacity(0.55), location: 0.55),
                    .init(color: .black, location: 1),
                ],
                startPoint: pose == .wide ? .leading : .bottom,
                endPoint: pose == .wide ? .trailing : .top
            )
        }
    }

    @ViewBuilder private var dots: some View {
        if facts.count > 1 {
            PageControl(count: facts.count, page: page)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { dotsHeight = $0 }
                .padding(Spacing.s24)
        }
    }

    private var page: Binding<Int> {
        Binding { shown } set: { show($0) }
    }

    /// One fact a swipe, stopping at the ends (`deckSwipe`, `stepWithin`).
    private var swipe: some Gesture {
        DragGesture(minimumDistance: Spacing.s24).onEnded { drag in
            guard abs(drag.translation.width) > abs(drag.translation.height) else { return }
            let next = shown + (drag.translation.width < 0 ? 1 : -1)
            if facts.indices.contains(next) { show(next) }
        }
    }

    private func show(_ index: Int) {
        guard facts.indices.contains(index) else { return }
        shown = index
        AccessibilityNotification.Announcement(facts[index].text).post()
    }
}
