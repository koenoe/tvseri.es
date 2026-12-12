import Core
import SwiftUI

/// The Spotlight (Home boards, "Top of Home"): trending series one slide at
/// a time, full-bleed under the side bar, words bottom-left. A native paging
/// scroll view (`scrollTargetBehavior(.paging)`), so horizontal swiping tracks
/// the finger cleanly without firing a slide's `NavigationLink`, and its
/// fractional scroll offset (`position`) continuously mixes one unified ground
/// colour across both slides' fades and the entire Home page below. Holds
/// immediately while touched, offscreen (< 50% visible), backgrounded, covered
/// by Search (`SearchState.isOpen`, read by its dots alone), or covered by a pushed page
/// (`homeStackCovered`) so zoom-back lands seamlessly on the exact slide and
/// colour it left.
struct SpotlightCarousel: View {
    let items: [Home.Tile]
    /// Live-interpolated ground colour shared across Spotlight and `HomeScreen`.
    let ground: SpotlightGround
    /// The safe area beside the art (the vertical bar's side), so the words
    /// keep the page margin from the visible edge while the art runs under.
    let insets: EdgeInsets

    /// The web's 8 s auto-advance (`spotlight-countdown`).
    static let interval: TimeInterval = 8

    @Environment(\.pose) private var pose
    @Environment(\.windowSize) private var window
    @Environment(\.spotlightScreenHeight) private var screen
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.homeStackCovered) private var stackCovered
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @State private var page: Int? = 0
    /// A finger dragging on the deck pauses its timer.
    @State private var touched = false
    /// Remains true through `.decelerating` so swipe-flick settlement triggers the selection haptic.
    @State private var userScrolling = false
    /// Fallback covered flag when hosted outside `HomeRoot` (e.g. tests).
    @State private var disappeared = false
    /// Less than half of the Spotlight on screen (`VISIBLE_SHARE`).
    @State private var offscreen = false
    /// Bumped when returning to view: resets the countdown cleanly.
    @State private var run = 0
    /// The page control's drawn size: centres on the web's dots row and keeps
    /// the hook clear of it open wide.
    @State private var pagesSize = CGSize.zero
    /// The deck's width, for the hook's room beside the dots.
    @State private var width: CGFloat = 0

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.spotlightBody)
        #endif
        let stageHeight = pose.spotlightHeight(screen: screen)
        let reach = HeroShadeRecipe(.spotlight, height: stageHeight, window: window).reach
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.offset) { index, tile in
                    SpotlightSlide(
                        tile: tile,
                        index: index,
                        insets: insets,
                        hookWidth: hookWidth,
                        slides: items,
                        ground: ground,
                        stageHeight: stageHeight,
                        reach: reach
                    )
                    .containerRelativeFrame(.horizontal)
                    .id(index)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.paging)
        .scrollPosition(id: $page)
        // Let `.elasticHero()` stretch upward past `y = 0` when pulling down
        // on Home's vertical ScrollView without clipping off the top edge
        // (slides already span the full display width, so horizontal neighbours
        // remain off-screen).
        .scrollClipDisabled(true)
        .onScrollPhaseChange { _, phase in
            touched = phase == .interacting || phase == .tracking
            userScrolling = phase == .interacting || phase == .tracking || phase == .decelerating
        }
        .sensoryFeedback(.selection, trigger: page) { _, _ in userScrolling }
        .scrollIndicators(.hidden)
        .onScrollVisibilityChange(threshold: 0.5) { visible in
            if visible, offscreen { run += 1 }
            offscreen = !visible
        }
        .onAppear { disappeared = false }
        .onDisappear { disappeared = true }
        .onChange(of: stackCovered) { wasCovered, isCovered in
            if wasCovered, !isCovered { run += 1 }
        }
        .onScrollGeometryChange(for: Double?.self) { geometry in
            guard geometry.containerSize.width > 0 else { return nil }
            return geometry.contentOffset.x / geometry.containerSize.width
        } action: { _, offset in
            guard let offset, !stackCovered else { return }
            ground.updatePosition(offset, slideCount: items.count)
        }
        .frame(height: stageHeight + reach)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        // Every slide's veil once the deck has painted, so a swipe never
        // meets a slide whose art waits for one (`HeroVeil`).
        .task(id: VeilDeck(backdrops: items.map(\.backdrop), size: CGSize(width: width, height: stageHeight))) {
            await prebakeVeils(stageHeight: stageHeight)
        }
        // Edge to edge: the art runs under the vertical bar, whose glass
        // floats over it; the words and dots keep the inset (`insets`).
        .ignoresSafeArea(.container, edges: .horizontal)
        // Scrolls up with the art.
        .floatingWordmark()
        // The web's dots row (`SPOTLIGHT_DOTS`), positioned relative to
        // `stageHeight` (above the `reach` ambient glow band).
        .overlay(alignment: pose.spotlightCentred ? .bottom : .bottomTrailing) {
            if items.count > 1 {
                SpotlightPageControl(
                    count: items.count,
                    ground: ground,
                    autoAdvance: autoAdvances ? Self.interval : nil,
                    paused: paused,
                    run: run,
                    onSelect: { index in
                        withAnimation(Self.pageChange(0.45, reduceMotion: reduceMotion)) { page = index }
                    },
                    onAdvance: { index in
                        withAnimation(Self.pageChange(0.6, reduceMotion: reduceMotion)) { page = index }
                    }
                )
                .onGeometryChange(for: CGSize.self) { $0.size } action: { pagesSize = $0 }
                // The overlay keeps the safe area (the bar's side) itself.
                .padding(.leading, pose.spotlightCentred ? Spacing.page : 0)
                .padding(.trailing, pose.spotlightCentred ? Spacing.page : Self.wideDotsInset)
                .padding(.bottom, reach + Self.dotsCentre(pose) - pagesSize.height / 2)
            }
        }
        // Pull the next Home section up over the softly fading ambient glow
        // without ever letting `UIScrollView` clip the glow at `stageHeight`.
        .padding(.bottom, -reach)
    }

    /// The dots' centre above the stage's foot: 6 on a phone (a 44 row at
    /// -16), 38 open wide (a 44 row at 16). May hang below the stage.
    private static func dotsCentre(_ pose: Pose) -> CGFloat {
        pose.spotlightCentred ? Spacing.s6 : Spacing.s16 + 22
    }

    /// `md:right-7`: the dots' row ends 28 from the edge (off the scale).
    private static let wideDotsInset: CGFloat = 28

    /// Open wide, the hook line ends 24 before the dots, which sit level
    /// with it at the foot; nil in portrait or without dots.
    private var hookWidth: CGFloat? {
        guard !pose.spotlightCentred, items.count > 1, width > 0, pagesSize.width > 0 else { return nil }
        let start = Spacing.page + insets.leading
        let dots = Self.wideDotsInset + insets.trailing + pagesSize.width
        return max(0, width - start - dots - Spacing.s24)
    }

    /// What the slides' veils are made for: a new deck or box makes them again.
    private struct VeilDeck: Equatable {
        let backdrops: [String]
        let size: CGSize
    }

    /// The slides beside the shown one first, then the rest of the deck.
    private func prebakeVeils(stageHeight: CGFloat) async {
        guard width > 0 else { return }
        let recipe = HeroShadeRecipe(.spotlight, height: stageHeight, window: window)
        let (shown, width, pose) = (page ?? 0, width, pose)
        let near = items.indices.filter { abs($0 - shown) <= 1 }
        let far = items.indices.filter { abs($0 - shown) > 1 }
        for batch in [near, far] {
            await withTaskGroup(of: Void.self) { group in
                for backdrop in batch.map({ items[$0].backdrop }) where !backdrop.isEmpty {
                    group.addTask { await HeroVeil.prebake(backdrop, recipe: recipe, width: width, pose: pose) }
                }
            }
        }
    }

    private var paused: Bool {
        touched || stackCovered || disappeared || offscreen || scenePhase != .active
    }

    private var autoAdvances: Bool {
        Self.autoAdvances(reduceMotion: reduceMotion, voiceOver: voiceOver, count: items.count)
    }

    /// A page change's motion: none with Reduce Motion, so a tap on the
    /// dots jumps (a71b247ab).
    static func pageChange(_ duration: Double, reduceMotion: Bool) -> Animation? {
        reduceMotion ? nil : .smooth(duration: duration)
    }

    /// The deck moves on by itself only with more than one slide, and never
    /// with Reduce Motion or VoiceOver on.
    static func autoAdvances(reduceMotion: Bool, voiceOver: Bool, count: Int) -> Bool {
        !reduceMotion && !voiceOver && count > 1
    }
}
