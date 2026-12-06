import Core
import SwiftUI

/// The Spotlight (Home boards, "Top of Home"): trending series one slide at
/// a time, full-bleed under the side bar, words bottom-left. A paging scroll
/// view, so its offset is the one source for the page control and for the
/// page's ground, which mixes from one slide's colour to the next as the
/// finger moves (`position`, fractional). It moves on by itself every 7 s,
/// except with Reduce Motion or VoiceOver; a swipe restarts the wait.
struct SpotlightCarousel: View {
    let items: [Home.Tile]
    /// Where the deck is, in slides: 1.5 is halfway from the second to the third.
    @Binding var position: Double
    /// The safe area beside the art (the vertical bar's side), so the words
    /// keep the page margin from the visible edge while the art runs under.
    let insets: EdgeInsets

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @State private var page: Int? = 0
    /// A finger on the deck pauses its timer.
    @State private var touched = false

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.offset) { index, tile in
                    SpotlightSlide(tile: tile, insets: insets, reservesPages: pose == .closed && pageControl != nil)
                        .containerRelativeFrame(.horizontal)
                        .id(index)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.paging)
        .scrollPosition(id: $page)
        .onScrollPhaseChange { _, phase in
            touched = phase == .interacting || phase == .tracking
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: Double.self) { geometry in
            geometry.containerSize.width > 0 ? geometry.contentOffset.x / geometry.containerSize.width : 0
        } action: { _, offset in
            position = min(max(offset, 0), Double(max(items.count - 1, 0)))
        }
        .frame(height: pose.spotlightHeight)
        // Edge to edge: the art runs under the vertical bar, whose glass
        // floats over it; the words and dots keep the inset (`insets`).
        .ignoresSafeArea(.container, edges: .horizontal)
        // Closed under the words, as the board; open at the bottom right.
        .overlay(alignment: pose == .closed ? .bottomLeading : .bottomTrailing) {
            if let pageControl {
                pageControl
                    .padding(.leading, Spacing.page + insets.leading)
                    .padding(.trailing, Spacing.page + insets.trailing)
                    .padding(.bottom, pose.spotlightFoot)
            }
        }
    }

    private var autoAdvances: Bool {
        !reduceMotion && !voiceOver && items.count > 1
    }

    /// The dots follow the finger (the slide nearest the deck's position);
    /// a tap or scrub on them pages the deck, and their timer moves it on.
    private var pageControl: PageControl? {
        guard items.count > 1 else { return nil }
        let current = Binding<Int> {
            Int(position.rounded())
        } set: { index in
            withAnimation(.smooth(duration: 0.4)) { page = index }
        }
        return PageControl(count: items.count, page: current, autoAdvance: autoAdvances ? 7 : nil, paused: touched) { index in
            withAnimation(.smooth(duration: 0.6)) { page = index }
        }
    }
}

extension Pose {
    /// The Spotlight's height: 470 closed, 500 held tall, 560 open wide.
    var spotlightHeight: CGFloat {
        switch self {
        case .closed: 470
        case .tall: 500
        case .wide: 560
        }
    }

    /// The words' distance from the Spotlight's foot: 24, 28, 32.
    var spotlightFoot: CGFloat {
        switch self {
        case .closed: 24
        case .tall: 28
        case .wide: 32
        }
    }
}

/// One slide: the backdrop under the board's two scrims (dark at the top
/// for the status bar, the slide's colour from below and from the left),
/// and the words bottom-left: the rank, title art, the meta line, the hook.
private struct SpotlightSlide: View {
    let tile: Home.Tile
    let insets: EdgeInsets
    /// Closed, the page control sits under the words: they keep its room.
    let reservesPages: Bool

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: "spotlight")
        NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                SpotlightArt(backdrop: tile.backdrop, ink: Color(ink: tile.color))
                SpotlightWords(tile: tile)
                    .frame(maxWidth: pose.spotlightWordsWidth, alignment: .leading)
                    .padding(.leading, Spacing.page + insets.leading)
                    .padding(.trailing, Spacing.page + insets.trailing)
                    .padding(.bottom, pose.spotlightFoot + (reservesPages ? 26 + Spacing.s12 : 0))
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .seriesZoomSource(route)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(tile.title)
        .accessibilityHint(tile.line)
    }
}

private extension Pose {
    /// The words' column: 338 closed, 541 held tall, 560 open wide.
    var spotlightWordsWidth: CGFloat {
        switch self {
        case .closed: 338
        case .tall: 541
        case .wide: 560
        }
    }

    /// Title art's box: 156 × 70, 214 × 96, 232 × 104.
    var spotlightLogo: CGSize {
        switch self {
        case .closed: CGSize(width: 156, height: 70)
        case .tall: CGSize(width: 214, height: 96)
        case .wide: CGSize(width: 232, height: 104)
        }
    }
}

private struct SpotlightArt: View {
    let backdrop: String
    let ink: Color

    var body: some View {
        Picture(backdrop, .backdrop)
            .overlay {
                LinearGradient(
                    stops: [
                        .init(color: .black.opacity(0.25), location: 0),
                        .init(color: .black.opacity(0), location: 0.2),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
                LinearGradient(
                    stops: [.init(color: ink.opacity(0), location: 0.5), .init(color: ink, location: 1)],
                    startPoint: .top,
                    endPoint: .bottom
                )
                LinearGradient(
                    stops: [.init(color: ink.opacity(0.6), location: 0), .init(color: ink.opacity(0), location: 0.5)],
                    startPoint: .leading,
                    endPoint: .trailing
                )
            }
            .clipped()
    }
}

private struct SpotlightWords: View {
    let tile: Home.Tile

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if !tile.label.isEmpty {
                RankPill(text: tile.label)
            }
            if tile.logo.isEmpty {
                Text(tile.title)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .lineLimit(pose == .wide ? 2 : 1)
                    .minimumScaleFactor(0.6)
            } else {
                Picture(tile.logo, .logo)
                    .frame(width: pose.spotlightLogo.width, height: pose.spotlightLogo.height, alignment: .bottomLeading)
            }
            if !tile.facts.isEmpty {
                SpotlightFacts(facts: tile.facts)
            }
            if !tile.line.isEmpty {
                Text(tile.line)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
            }
        }
    }
}

/// The meta line: year, seasons and genres with the web's icons.
private struct SpotlightFacts: View {
    let facts: [String]

    var body: some View {
        HStack(spacing: Spacing.s16) {
            ForEach(Array(facts.prefix(3).enumerated()), id: \.offset) { index, fact in
                MetaItem(text: fact, glyph: Self.glyphs[index])
                    .layoutPriority(index == 2 ? 0 : 1)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private static let glyphs: [Glyph] = [.calendar13, .season13, .tag13]
}

/// "#1 trending this week": a 24 pt outlined pill, the web's rank chip.
private struct RankPill: View {
    let text: String

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: Spacing.s6) {
            Image(Glyph.trending13.image(bold: legibility == .bold))
                .accessibilityHidden(true)
            Text(text)
                .kitFont(.meta)
                .monospacedDigit()
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
        .padding(.horizontal, 10)
        .frame(height: 24)
        .overlay(Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 1))
    }
}
