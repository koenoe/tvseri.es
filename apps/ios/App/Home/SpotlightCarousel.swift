import Core
import SwiftUI

/// The Spotlight (Home boards, "Top of Home"): trending series one slide at
/// a time, full-bleed under the side bar, words bottom-left. A native paging
/// scroll view (`scrollTargetBehavior(.paging)`), so horizontal swiping tracks
/// the finger cleanly without firing a slide's `NavigationLink`, and its
/// fractional scroll offset (`position`) continuously mixes one unified ground
/// colour across both slides' fades and the entire Home page below. Holds
/// immediately while touched, offscreen (< 50% visible), backgrounded, covered
/// by Search (`searchOverlayOpen`), or covered by a pushed page
/// (`homeStackCovered`) so zoom-back lands seamlessly on the exact slide and
/// colour it left.
struct SpotlightCarousel: View {
    let items: [Home.Tile]
    /// Fractional slide position (`1.5` is halfway between slide 1 and 2);
    /// drives the unified page + slide fade colour every frame.
    @Binding var position: Double
    /// The unified ground colour for `position`, shared with `HomeScreen`.
    let groundColor: Color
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
    @Environment(\.searchOverlayOpen) private var searchOpen
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @State private var page: Int? = 0
    /// A finger dragging on the deck pauses its timer.
    @State private var touched = false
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
                        groundColor: groundColor,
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
        }
        .sensoryFeedback(.selection, trigger: page) { _, _ in touched }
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
            position = min(max(offset, 0), Double(max(items.count - 1, 0)))
        }
        .frame(height: stageHeight + reach)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        // Edge to edge: the art runs under the vertical bar, whose glass
        // floats over it; the words and dots keep the inset (`insets`).
        .ignoresSafeArea(.container, edges: .horizontal)
        // Brand wordmark floating cleanly over the edge-to-edge Spotlight art
        // (never in a `ToolbarItem(.topBarLeading)` which creates an opaque top
        // nav bar slab on Closed Duo). Aligns vertically with the top-right
        // `@handle`/`Sign in` pill on Held Tall (`insets.top - 22` nav bar center)
        // and with the top-right status clock on Closed & Open Wide.
        .overlay(alignment: .topLeading) {
            let logoHeight: CGFloat = pose == .wide ? 24 : 20
            let topInset: CGFloat = if pose == .tall, insets.top > 50 {
                insets.top - 22 - logoHeight / 2
            } else {
                max(Spacing.s20, insets.top + Spacing.s16)
            }
            Image("BrandWordmark")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(height: logoHeight)
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.35), radius: 8, y: 1)
                .padding(.leading, Spacing.page + insets.leading)
                .padding(.top, topInset)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        // The web's dots row (`SPOTLIGHT_DOTS`), positioned relative to
        // `stageHeight` (above the `reach` ambient glow band).
        .overlay(alignment: pose.spotlightCentred ? .bottom : .bottomTrailing) {
            if let pageControl {
                pageControl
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

    private var paused: Bool {
        touched || stackCovered || searchOpen || disappeared || offscreen || scenePhase != .active
    }

    private var autoAdvances: Bool {
        !reduceMotion && !voiceOver && items.count > 1
    }

    /// The dots follow the finger; tapping a dot or letting the 8 s timer
    /// complete slides smoothly to the target slide, updating the whole screen
    /// ground in lockstep via `onScrollGeometryChange`.
    private var pageControl: PageControl? {
        guard items.count > 1 else { return nil }
        let current = Binding<Int> {
            Int(position.rounded())
        } set: { index in
            withAnimation(reduceMotion ? nil : .smooth(duration: 0.45)) { page = index }
        }
        return PageControl(
            count: items.count,
            page: current,
            autoAdvance: autoAdvances ? Self.interval : nil,
            paused: paused,
            run: run
        ) { index in
            withAnimation(reduceMotion ? nil : .smooth(duration: 0.6)) { page = index }
        }
    }
}
