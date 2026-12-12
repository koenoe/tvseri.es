import Core
import Foundation
import Observation
import SwiftUI

/// Live-interpolated Spotlight ground state isolated from `HomeScreen`,
/// `SpotlightCarousel`, and `SpotlightSlide` bodies so 120 Hz horizontal drags
/// only re-evaluate the tiny background, the shades' ink gradients
/// (`HeroInkLayer`) and the page dots.
@Observable
final class SpotlightGround {
    var position = 0.0
    var activeIndex = 0

    func updatePosition(_ raw: Double, slideCount: Int) {
        let maxIndex = max(slideCount - 1, 0)
        let clamped = min(max(raw, 0), Double(maxIndex))
        if position != clamped {
            position = clamped
        }
        let rounded = Int(clamped.rounded())
        if activeIndex != rounded {
            activeIndex = rounded
        }
    }

    /// The page ground interpolates continuously between adjacent Spotlight
    /// slides as the deck scrolls, so the screen background and both slides'
    /// fades morph as one smooth colour with zero seam or post-pop flash.
    func color(for slides: [Home.Tile]) -> Color {
        guard !slides.isEmpty else { return Color(.ground) }
        let clamped = min(max(position, 0), Double(slides.count - 1))
        let low = Int(clamped.rounded(.down))
        let high = min(low + 1, slides.count - 1)
        let fraction = clamped - Double(low)
        let from = Color(ink: slides[low].color)
        guard low != high, fraction > 0 else { return from }
        return from.mix(with: Color(ink: slides[high].color), by: fraction)
    }
}

/// Leaf background fill observing `SpotlightGround.position`.
struct SpotlightGroundFill: View {
    let slides: [Home.Tile]
    let ground: SpotlightGround

    var body: some View {
        ground.color(for: slides).ignoresSafeArea()
    }
}

/// A slide's hero shade on the deck's live ground colour. It hands the shade
/// a way to read the colour rather than the colour itself, so a drag
/// (`SpotlightGround.position`, every frame) re-runs only the shade's ink
/// gradients: not this view, not the shade's pictures, not the slide's
/// words or links.
struct SpotlightSlideHero: View {
    let backdrop: String
    let color: String
    let slides: [Home.Tile]
    let ground: SpotlightGround
    let stageHeight: CGFloat

    var body: some View {
        HeroShade(
            kind: .spotlight,
            backdrop: backdrop,
            color: color,
            liveInk: { [ground, slides] in ground.color(for: slides) },
            includeReachInFrame: true,
            height: stageHeight
        )
        // The series hero's stretch on a pull down; the words stay put.
        .elasticHero()
        .allowsHitTesting(false)
    }
}

/// Leaf page-control observer reading only `SpotlightGround.activeIndex`
/// so page dots update on slide crossings instead of at 120 Hz. It reads
/// Search's state itself: read by the deck, each Search open and close
/// re-ran every slide under the keyboard's rise (12 Dec, `SearchOpenTests`).
struct SpotlightPageControl: View {
    let count: Int
    let ground: SpotlightGround
    let autoAdvance: TimeInterval?
    let paused: Bool
    /// The shell's; none where Home is hosted alone.
    @Environment(SearchState.self) private var search: SearchState?
    let run: Int
    let onSelect: (Int) -> Void
    let onAdvance: (Int) -> Void

    var body: some View {
        let binding = Binding<Int> {
            ground.activeIndex
        } set: { index in
            onSelect(index)
        }
        PageControl(
            count: count,
            page: binding,
            autoAdvance: autoAdvance,
            paused: paused || search?.isOpen == true,
            run: run,
            onAdvance: onAdvance
        )
    }
}
