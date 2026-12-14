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

    /// Each fact's backdrop shaded in its own `backdropColor` (matching web's
    /// `pictureShade` = `color` mixed 50% with black): full-opacity still shaded
    /// from the bottom on narrow poses (plus a subtle top band behind the label
    /// and dots) and from the leading side open wide, so Home's Spotlight ground
    /// never bleeds through.
    private func pictures(activeIndex: Int) -> some View {
        ZStack {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                let shade = factShade(fact.show.color)
                Picture(fact.show.backdrop, .hero, slot: .card)
                    .background(shade)
                    .overlay {
                        ZStack {
                            if pose == .wide {
                                LinearGradient(
                                    stops: [
                                        .init(color: shade.opacity(0.96), location: 0),
                                        .init(color: shade.opacity(0.86), location: 0.42),
                                        .init(color: shade.opacity(0.45), location: 0.72),
                                        .init(color: shade.opacity(0.18), location: 1),
                                    ],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                                RadialGradient(
                                    stops: [
                                        .init(color: shade.opacity(0.84), location: 0),
                                        .init(color: shade.opacity(0.55), location: 0.5),
                                        .init(color: .clear, location: 1),
                                    ],
                                    center: .topTrailing,
                                    startRadius: 0,
                                    endRadius: 220
                                )
                            } else {
                                LinearGradient(
                                    stops: [
                                        .init(color: shade.opacity(0.97), location: 0),
                                        .init(color: shade.opacity(0.86), location: 0.7),
                                        .init(color: shade.opacity(0.45), location: 1),
                                    ],
                                    startPoint: .bottom,
                                    endPoint: .top
                                )
                                LinearGradient(
                                    stops: [
                                        .init(color: shade.opacity(0.75), location: 0),
                                        .init(color: shade.opacity(0.7), location: 0.16),
                                        .init(color: .clear, location: 0.36),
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

    private func factShade(_ hex: String) -> Color {
        guard !hex.isEmpty else {
            return Color(red: 14 / 255, green: 16 / 255, blue: 17 / 255)
        }
        return Color(ink: hex).mix(with: .black, by: 0.5)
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
