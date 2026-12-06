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
    /// A slide opened its series, or the page is covered: the deck holds its
    /// slide so the zoom back lands where it left (from the tap until Home
    /// shows again).
    @State private var holding = false
    /// Home is covered by a pushed page.
    @State private var covered = false

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.offset) { index, tile in
                    SpotlightSlide(tile: tile, index: index, insets: insets, reservesPages: pose == .closed && pageControl != nil)
                        .containerRelativeFrame(.horizontal)
                        .id(index)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.paging)
        // The shade's glow runs past the Spotlight's foot into the page.
        .scrollClipDisabled()
        .scrollPosition(id: $page)
        .onScrollPhaseChange { _, phase in
            touched = phase == .interacting || phase == .tracking
        }
        .scrollIndicators(.hidden)
        .simultaneousGesture(TapGesture().onEnded { hold() })
        .onAppear {
            covered = false
            holding = false
        }
        .onDisappear {
            covered = true
            holding = true
        }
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

    /// Holds the deck from a tap; a tap that pushed nothing (one that only
    /// stopped a swipe) lets go again a moment later.
    private func hold() {
        holding = true
        Task {
            try? await Task.sleep(for: .seconds(1.5))
            if !covered { holding = false }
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
        return PageControl(count: items.count, page: current, autoAdvance: autoAdvances ? 7 : nil, paused: touched || holding) { index in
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

extension Pose {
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
