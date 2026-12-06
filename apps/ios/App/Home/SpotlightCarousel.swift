import Core
import SwiftUI

/// The Spotlight (Home boards, "Top of Home"): trending series one slide at
/// a time, full-bleed under the side bar, words bottom-left. A paging scroll
/// view, so its offset is the one source for the page control and for the
/// page's ground, which mixes from one slide's colour to the next as the
/// finger moves (`position`, fractional). It moves on by itself every 7 s
/// and holds still by the web's one rule (`useAutoAdvance`): a finger on
/// it, less than half of it on screen, the app not active, a page pushed
/// over Home; never with Reduce Motion or VoiceOver. Held, the slide (and
/// so the page's colour) stays; back in view its countdown starts again.
struct SpotlightCarousel: View {
    let items: [Home.Tile]
    /// Where the deck is, in slides: 1.5 is halfway from the second to the third.
    @Binding var position: Double
    /// The safe area beside the art (the vertical bar's side), so the words
    /// keep the page margin from the visible edge while the art runs under.
    let insets: EdgeInsets

    @Environment(\.pose) private var pose
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @State private var page: Int? = 0
    /// A finger on the deck pauses its timer.
    @State private var touched = false
    /// A slide opened its series, or the page is covered: the deck holds its
    /// slide so the zoom back lands where it left (from the tap until Home
    /// shows again).
    @State private var holding = false
    /// Less than half of the Spotlight on screen (`VISIBLE_SHARE`).
    @State private var offscreen = false
    /// Bumped when it comes back into view: the countdown starts from zero.
    @State private var run = 0
    /// The page control's height, which the closed words keep under them.
    @State private var pagesHeight: CGFloat = 26

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.offset) { index, tile in
                    SpotlightSlide(tile: tile, index: index, insets: insets, pagesRoom: pose == .closed && items.count > 1 ? pagesHeight : 0)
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
        .onScrollVisibilityChange(threshold: 0.5) { visible in
            if visible, offscreen { run += 1 }
            offscreen = !visible
        }
        .simultaneousGesture(TapGesture().onEnded { holding = true })
        .onAppear { holding = false }
        .onDisappear { holding = true }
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
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { pagesHeight = $0 }
                    .padding(.leading, Spacing.page + insets.leading)
                    .padding(.trailing, Spacing.page + insets.trailing)
                    .padding(.bottom, pose.spotlightFoot)
            }
        }
    }

    private var paused: Bool {
        touched || holding || offscreen || scenePhase != .active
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
        return PageControl(count: items.count, page: current, autoAdvance: autoAdvances ? 7 : nil, paused: paused, run: run) { index in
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

    /// The words' and the dots' distance from the Spotlight's foot: 24,
    /// 28 (the tall board's own, off the scale), 32.
    var spotlightFoot: CGFloat {
        switch self {
        case .closed: Spacing.s24
        case .tall: 28
        case .wide: Spacing.s32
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
