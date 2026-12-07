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
    @Environment(\.spotlightScreenHeight) private var screen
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
    /// The page control's drawn size: its height centres it on the web's
    /// dots row, its width keeps the hook clear of it open wide.
    @State private var pagesSize = CGSize.zero
    /// The deck's width, for the hook's room beside the dots.
    @State private var width: CGFloat = 0

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.offset) { index, tile in
                    SpotlightSlide(tile: tile, index: index, insets: insets, hookWidth: hookWidth)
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
        .frame(height: pose.spotlightHeight(screen: screen))
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        // Edge to edge: the art runs under the vertical bar, whose glass
        // floats over it; the words and dots keep the inset (`insets`).
        .ignoresSafeArea(.container, edges: .horizontal)
        // The web's dots row (`SPOTLIGHT_DOTS`): portrait centred on its
        // own 44 pt row hanging 16 past the stage (`-bottom-4`), so its centre
        // is 6 above the foot; open wide at the row's end, 28 in
        // (`md:right-7`) on a row 16 above the foot (`md:bottom-4`).
        .overlay(alignment: pose.spotlightCentred ? .bottom : .bottomTrailing) {
            if let pageControl {
                pageControl
                    .onGeometryChange(for: CGSize.self) { $0.size } action: { pagesSize = $0 }
                    // The overlay keeps the safe area (the bar's side) itself.
                    .padding(.leading, pose.spotlightCentred ? Spacing.page : 0)
                    .padding(.trailing, pose.spotlightCentred ? Spacing.page : Self.wideDotsInset)
                    .padding(.bottom, Self.dotsCentre(pose) - pagesSize.height / 2)
            }
        }
    }

    /// Holds the deck from a tap; a tap that pushed nothing (one that only
    /// stopped a swipe) lets go again once nothing has covered Home for 3 s.
    /// A push can take over 1.5 s to cover Home on a loaded device (the
    /// runner's SpotlightHoldTests caught the deck moving under the page),
    /// so it checks each second rather than once.
    private func hold() {
        holding = true
        Task {
            for _ in 0..<3 {
                try? await Task.sleep(for: .seconds(1))
                if covered { return }
            }
            holding = false
        }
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
        touched || holding || offscreen || scenePhase != .active
    }

    private var autoAdvances: Bool {
        !reduceMotion && !voiceOver && items.count > 1
    }

    /// The dots follow the finger (the slide nearest the deck's position);
    /// a tap on them pages the deck, and their timer moves it on. With
    /// Reduce Motion a tap jumps: nothing travels.
    private var pageControl: PageControl? {
        guard items.count > 1 else { return nil }
        let current = Binding<Int> {
            Int(position.rounded())
        } set: { index in
            withAnimation(reduceMotion ? nil : .smooth(duration: 0.4)) { page = index }
        }
        return PageControl(count: items.count, page: current, autoAdvance: autoAdvances ? 7 : nil, paused: paused, run: run) { index in
            withAnimation(.smooth(duration: 0.6)) { page = index }
        }
    }
}
