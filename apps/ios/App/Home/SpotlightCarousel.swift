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
    /// Home is covered by a pushed page.
    @State private var covered = false
    /// Less than half of the Spotlight on screen (`VISIBLE_SHARE`).
    @State private var offscreen = false
    /// Bumped when it comes back into view: the countdown starts from zero.
    @State private var run = 0
    /// The page control's drawn size: its height centres it on the board's
    /// dots row, its width keeps the hook clear of it open.
    @State private var pagesSize = CGSize(width: 0, height: Self.pagesRow)
    /// The deck's width, for the hook's room beside the dots.
    @State private var width: CGFloat = 0

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.offset) { index, tile in
                    SpotlightSlide(tile: tile, index: index, insets: insets, pagesRoom: pagesRoom, hookWidth: hookWidth)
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
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        // Edge to edge: the art runs under the vertical bar, whose glass
        // floats over it; the words and dots keep the inset (`insets`).
        .ignoresSafeArea(.container, edges: .horizontal)
        // Closed under the words, as the board; open at the bottom right.
        .overlay(alignment: pose == .closed ? .bottomLeading : .bottomTrailing) {
            if let pageControl {
                pageControl
                    .onGeometryChange(for: CGSize.self) { $0.size } action: { pagesSize = $0 }
                    // Its first dot (closed) or last (open) on the board's.
                    .padding(.leading, Spacing.page + insets.leading + Self.dotsOffset)
                    .padding(.trailing, Spacing.page + insets.trailing + Self.dotsOffset)
                    // Centred on the board's 26 pt dots row at the foot.
                    .padding(.bottom, max(0, pose.spotlightFoot + (Self.pagesRow - pagesSize.height) / 2))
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

    /// The board's dots row (`k-pages`): 26 tall, its dots 10 in from its
    /// ends. Apple's control draws its own dots (the owner's call) with
    /// about 1.3 pt of its own inset (measured at 3×), so it shifts by the
    /// rest to put its end dots where the board's are.
    private static let pagesRow: CGFloat = 26
    private static let dotsOffset: CGFloat = 10 - 4 / 3

    /// Closed the dots get their own row 12 under the words (the board's
    /// stack); open they sit beside the words.
    private var pagesRoom: CGFloat {
        pose == .closed && items.count > 1 ? Self.pagesRow : 0
    }

    /// Open, the hook line ends 24 before the dots, which sit level with it
    /// at the foot (Home · open tall and wide); nil closed or without dots.
    private var hookWidth: CGFloat? {
        guard pose != .closed, items.count > 1, width > 0, pagesSize.width > 0 else { return nil }
        let start = Spacing.page + insets.leading
        let dots = Spacing.page + insets.trailing + Self.dotsOffset + pagesSize.width
        return max(0, width - start - dots - Spacing.s24)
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
