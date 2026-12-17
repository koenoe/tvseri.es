import SwiftUI

/// A sidebar beside a page, put away and brought back by its button: the
/// Library's menu and Settings' list open wide. The page is laid out at its
/// final width at once and the two slide together, the column off the
/// leading edge and the page over into its room (owner, 17 Dec: "Slide,
/// both"), so nothing re-wraps in the motion. Animating the column's width
/// laid the page out again at every width between, 10 to 15 ms a frame.
///
/// The column stays made while put away (its teardown at the spring's end
/// cost a frame), out of reach and unread. Only the button slides it: a
/// change of `present` (a fold, a covered page) swaps it at once. Unclipped,
/// so the page's ground and its bar run under the safe area as before; a
/// container with an edge inside the window clips it (Settings' card).
struct SidebarColumns<Sidebar: View, Page: View>: View {
    /// This form has the column (open wide, with room for it)
    let present: Bool
    /// The button's choice: put away
    let hidden: Bool
    var width: CGFloat = LibrarySidebarSurface.systemSidebarWidth
    @ViewBuilder let sidebar: () -> Sidebar
    @ViewBuilder let page: () -> Page

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let open = present && !hidden
        GeometryReader { proxy in
            ZStack(alignment: .topLeading) {
                if present {
                    sidebar()
                        .frame(width: width, height: proxy.size.height)
                        // Reduce Motion: it fades where it stands
                        .offset(x: open || reduceMotion ? 0 : -width)
                        .opacity(open || !reduceMotion ? 1 : 0)
                        .accessibilityHidden(!open)
                        .allowsHitTesting(open)
                }
                page()
                    .frame(width: max(0, proxy.size.width - (open ? width : 0)), height: proxy.size.height)
                    // The final width at once: the button's animation stops
                    // here, so nothing inside re-lays out per frame
                    .transaction(value: open) { $0.animation = nil }
                    .offset(x: open ? width : 0)
                    .transaction(value: open) { if reduceMotion { $0.animation = nil } }
            }
            .animation(SidebarMotion.animation(reduceMotion: reduceMotion), value: hidden)
        }
    }
}
