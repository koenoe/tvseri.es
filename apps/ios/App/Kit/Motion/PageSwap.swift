import SwiftUI

/// One page of a card giving way to another in place (the welcome's series
/// card and its "I'm up to…" picker): the swap (`Swap`) staged so the two
/// are never drawn at once. The page leaves with `Swap.leave`; only once
/// it's gone does the next one mount, its height springing the card to its
/// own (`resize`, the card's spring) as it fades in and rises with
/// `Swap.arrive`. A crossfade put two pages of text over each other, and
/// the card held the taller one's height until the end, then jumped (owner's
/// recording, 16 Dec). Reduce Motion: the same fades, one after the other,
/// with no rise and the height snapping.
enum PageSwap {
    /// The card's height between the two pages: the spring its overlays
    /// already resize with.
    static let resize = Animation.snappy(duration: 0.28)

    /// The swap's length, the leave then the arrival.
    static let duration = Swap.leaveDuration + Swap.arriveDuration

    /// What the swap draws at one moment: which page, how opaque, how far
    /// below its place.
    struct Frame: Equatable {
        /// The page it goes to; the one it leaves otherwise.
        let showsTarget: Bool
        let opacity: Double
        let rise: CGFloat

        /// Each side's opacity: the side not drawn is 0.
        var leaving: Double { showsTarget ? 0 : opacity }
        var arriving: Double { showsTarget ? opacity : 0 }
    }

    /// The swap at `progress` (0 to 1) of its length, on the curves its
    /// animations run: `Swap`'s ease-out.
    static func frame(at progress: Double, reduceMotion: Bool) -> Frame {
        let time = min(max(progress, 0), 1) * duration
        if time < Swap.leaveDuration {
            let leave = UnitCurve.easeOut.value(at: time / Swap.leaveDuration)
            return Frame(showsTarget: false, opacity: 1 - leave, rise: 0)
        }
        let arrive = UnitCurve.easeOut.value(at: (time - Swap.leaveDuration) / Swap.arriveDuration)
        let rise = reduceMotion ? 0 : Swap.rise * (1 - arrive)
        return Frame(showsTarget: true, opacity: arrive, rise: rise)
    }

    /// A swap held still for a window test's frames: from `from` to the
    /// stage's page, at `progress`.
    struct Still<Page: Hashable> {
        let from: Page
        let progress: Double
    }
}

/// Draws `content` for `page`, one page at a time, swapping by `PageSwap`.
/// Whatever holds it takes the mounted page's height, so it resizes once,
/// between the two pages, while nothing is drawn but the incoming page
/// fading in. A page asked back while it leaves fades back in; asked away
/// while it arrives, it leaves from where it is. The leaving page takes no
/// touch and is hidden from VoiceOver.
struct PageSwapStage<Page: Hashable, Content: View>: View {
    let page: Page
    /// Window tests: the swap drawn still, no animation.
    var still: PageSwap.Still<Page>?
    @ViewBuilder let content: (Page) -> Content

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var mounted: Page
    @State private var opacity: Double = 1
    @State private var rise: CGFloat = 0
    /// Each swap; a completion from an earlier one does nothing.
    @State private var run = 0

    init(page: Page, still: PageSwap.Still<Page>? = nil, @ViewBuilder content: @escaping (Page) -> Content) {
        self.page = page
        self.still = still
        self.content = content
        _mounted = State(initialValue: page)
    }

    var body: some View {
        let frame = still.map { PageSwap.frame(at: $0.progress, reduceMotion: reduceMotion) }
        let drawn = still.map { frame?.showsTarget == true ? page : $0.from } ?? mounted
        let shownOpacity = frame?.opacity ?? opacity
        let shownRise = frame?.rise ?? rise
        let settled = still == nil ? mounted == page : frame?.showsTarget == true

        content(drawn)
            // The page itself never fades in or out by a transition: its
            // opacity below is the swap's. Set on both sides of the
            // identity, so the page replaced inside the resize's animation
            // goes at once whichever one governs it.
            .transition(.identity)
            .id(drawn)
            .transition(.identity)
            // One layer fades, so nothing inside shows through another.
            .compositingGroup()
            .opacity(shownOpacity)
            // A visual effect, so nothing relays out as it rises.
            .visualEffect { view, _ in view.offset(y: shownRise) }
            .allowsHitTesting(settled)
            .accessibilityHidden(!settled)
            .onChange(of: page) { _, next in
                guard still == nil else { return }
                go(to: next)
            }
            // The new page has drawn once, out of sight and below its place;
            // the fade and rise start from that frame.
            .onChange(of: mounted) {
                guard still == nil else { return }
                withAnimation(Swap.arrive) {
                    opacity = 1
                    rise = 0
                }
            }
    }

    private func go(to next: Page) {
        run += 1
        let current = run
        guard next != mounted else {
            // Asked back before it went: it fades back where it is.
            withAnimation(Swap.arrive) {
                opacity = 1
                rise = 0
            }
            return
        }
        withAnimation(Swap.leave) {
            opacity = 0
        } completion: {
            guard run == current else { return }
            // Out of sight, so it starts below its place without a move;
            // the card's height springs to the new page's from here.
            rise = reduceMotion ? 0 : Swap.rise
            withAnimation(reduceMotion ? nil : PageSwap.resize) {
                mounted = next
            }
        }
    }
}
