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
}

/// Draws `content` for `page`, one page at a time, swapping by `PageSwap`.
/// Whatever holds it takes the mounted page's height, so it resizes once,
/// between the two pages, while nothing is drawn but the incoming page
/// fading in. A page asked back while it leaves fades back in; asked away
/// while it arrives, it leaves from where it is. The leaving page takes no
/// touch and is hidden from VoiceOver.
struct PageSwapStage<Page: Hashable, Content: View>: View {
    let page: Page
    @ViewBuilder let content: (Page) -> Content

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var mounted: Page
    @State private var opacity: Double = 1
    @State private var rise: CGFloat = 0
    /// Each swap; a completion from an earlier one does nothing.
    @State private var run = 0

    init(page: Page, @ViewBuilder content: @escaping (Page) -> Content) {
        self.page = page
        self.content = content
        _mounted = State(initialValue: page)
    }

    var body: some View {
        let settled = mounted == page

        content(mounted)
            // The page itself never fades in or out by a transition: its
            // opacity below is the swap's.
            .replacedAtOnce(id: mounted)
            // One layer fades, so nothing inside shows through another.
            .compositingGroup()
            .opacity(opacity)
            // A visual effect, so nothing relays out as it rises.
            .visualEffect { [rise] view, _ in view.offset(y: rise) }
            .allowsHitTesting(settled)
            .accessibilityHidden(!settled)
            .onChange(of: page) { _, next in go(to: next) }
            // The new page has drawn once, out of sight and below its place;
            // the fade and rise start from that frame.
            .onChange(of: mounted) {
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

extension View {
    /// The page `id` names, among pages that take each other's place: the
    /// one before goes at once, whatever animation runs through the change,
    /// and what comes moves in by its own state. One transition can't do
    /// both: with an insertion and `.identity` as its removal, a page whose
    /// keyboard closed in the same update stood through the next one until
    /// the keyboard was down (owner, 28 Dec).
    func replacedAtOnce(id: some Hashable) -> some View {
        transition(.identity)
            .id(id)
            .transition(.identity)
    }
}
