import Artwork
import Core
import SwiftUI

/// Did you know (the board's "9 · Feature · Did you know", the web's
/// `FactDeck`): the facts stacked in one card (black/22, r16), one shown,
/// crossfading over 0.5 s; the page control sits top right opposite the label,
/// and a sideways swipe also steps through facts, stopping at the ends. Every
/// fact keeps the card's height, the tallest one's (340 open wide), so a pick
/// never moves the page. VoiceOver hears the new fact's sentence.
struct DidYouKnowCard: View {
    let label: String
    let facts: [Home.Feature.DidYouKnow.Fact]

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = 0

    var body: some View {
        if !facts.isEmpty {
            let activeIndex = min(max(0, shown), facts.count - 1)
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(alignment: .center, spacing: Spacing.s12) {
                    FeatureLabel(title: label, glyph: Home.Feature.Kind.didYouKnow.labelGlyph)
                    Spacer(minLength: 0)
                    if facts.count > 1 {
                        PageControl(count: facts.count, page: page)
                    }
                }
                .padding(.horizontal, Spacing.s24)
                .padding(.top, Spacing.s20)

                ZStack(alignment: .topLeading) {
                    ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                        FactSlide(fact: fact)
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

    /// Each fact's backdrop shaded in its own `backdropColor` (`Color(ink:)`):
    /// opens up over the faces/artwork while gently grounding the label, dots
    /// and copy in the show's own hue (matching `WhatsOnScreen`).
    private func pictures(activeIndex: Int) -> some View {
        ZStack {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                let ink = factInk(fact.show.color)
                Picture(fact.show.backdrop, .hero, slot: .card)
                    .background(ink)
                    .overlay {
                        ZStack {
                            if pose == .wide {
                                LinearGradient(
                                    stops: [
                                        .init(color: ink.opacity(0.94), location: 0),
                                        .init(color: ink.opacity(0.76), location: 0.36),
                                        .init(color: ink.opacity(0.18), location: 0.68),
                                        .init(color: .clear, location: 0.92),
                                    ],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                                RadialGradient(
                                    stops: [
                                        .init(color: ink.opacity(0.5), location: 0),
                                        .init(color: .clear, location: 1),
                                    ],
                                    center: .topTrailing,
                                    startRadius: 0,
                                    endRadius: 180
                                )
                            } else {
                                LinearGradient(
                                    stops: [
                                        .init(color: ink.opacity(0.52), location: 0),
                                        .init(color: ink.opacity(0.12), location: 0.28),
                                        .init(color: ink.opacity(0.32), location: 0.48),
                                        .init(color: ink.opacity(0.84), location: 0.78),
                                        .init(color: ink.opacity(0.94), location: 1),
                                    ],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            }
                        }
                    }
                    .opacity(index == activeIndex ? 1 : 0)
            }
        }
    }

    private func factInk(_ hex: String) -> Color {
        guard !hex.isEmpty else {
            return Color(red: 14 / 255, green: 16 / 255, blue: 17 / 255)
        }
        return Color(ink: hex)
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
