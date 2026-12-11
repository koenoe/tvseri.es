import Core
import SwiftUI

/// The identity pill's quick switcher, as Slack's channel card (owner,
/// 11 Dec): tapped, the pill grows in place into a glass card over the dimmed
/// page, down and to the trailing side. Its header is the pill expanded: the
/// handle and its line stay exactly where they were, a ✕ comes in at the
/// leading end. Under it the menu's pages (the shown one marked, counts on
/// the right), then the identity's details (`LibraryMenuPages`, the menu's
/// own). A page, ✕, a tap outside or a swipe down closes it, and it shrinks
/// back into the pill. No ⋯: there is no action for it.
///
/// A full-screen cover with a clear background, presented without the
/// system's slide, so the card lies over the bars wherever the Library is
/// (yours in the tab, a member's pushed on a stack). The menu button keeps
/// its own job: the sliding menu or the sidebar.
struct LibraryIdentityCard: View {
    @Bindable var session: ProfileSession
    /// The pill's frame in the window: where the card grows from.
    let pill: CGRect
    let onClosed: () -> Void

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    @State private var open = false
    @State private var closing = false

    /// A spring with no bounce, smooth at 120 Hz.
    private static let motion = Animation.spring(duration: 0.38, bounce: 0)
    /// The ✕'s room at the card's leading end, over the menu button's circle.
    private static let closeRoom: CGFloat = 56
    private static let radius: CGFloat = 24

    var body: some View {
        GeometryReader { room in
            let window = room.frame(in: .global)
            let shown = open || reduceMotion
            let card = frame(in: window.size, safe: room.safeAreaInsets, open: shown)
            ZStack(alignment: .topLeading) {
                Color.black.opacity(shown ? 0.4 : 0)
                    .ignoresSafeArea()
                    .contentShape(.rect)
                    .onTapGesture { close() }
                    .accessibilityHidden(true)
                content(card: card, window: window, shown: shown)
                    .frame(width: card.width, height: card.height, alignment: .topLeading)
                    .clipShape(.rect(cornerRadius: shown ? Self.radius : LibraryIdentityPillLabel.height / 2))
                    // The menu card's dark tint (`LibrarySidebarSurface`), so
                    // the rows read over bright art.
                    .glassEffect(.regular.tint(LibrarySidebarSurface.panel), in: .rect(cornerRadius: shown ? Self.radius : LibraryIdentityPillLabel.height / 2))
                    .offset(x: card.minX - window.minX, y: card.minY - window.minY)
                    .gesture(DragGesture(minimumDistance: 24).onEnded { drag in
                        if drag.translation.height > 60 { close() }
                    })
            }
            .opacity(reduceMotion ? (open ? 1 : 0) : 1)
        }
        .ignoresSafeArea()
        .presentationBackground(.clear)
        .accessibilityAction(.escape) { close() }
        .onAppear {
            withAnimation(reduceMotion ? .easeOut(duration: 0.2) : Self.motion) { open = true }
        }
    }

    /// Closed (the first and last frames) the pill's own frame; open from the
    /// menu button's place to near the room's trailing edge, down to its foot.
    private func frame(in size: CGSize, safe: EdgeInsets, open: Bool) -> CGRect {
        guard open else { return pill }
        let minX = max(Spacing.s8, pill.minX - Self.closeRoom)
        let maxX = size.width - max(safe.trailing, Spacing.s16)
        let maxY = size.height - max(safe.bottom, Spacing.s16)
        return CGRect(x: minX, y: pill.minY, width: max(pill.width, min(maxX - minX, 440)), height: max(pill.height, maxY - pill.minY))
    }

    private func content(card: CGRect, window: CGRect, shown: Bool) -> some View {
        let subtitle = LibraryIdentityPill.subtitle(
            identity: session.identity,
            compact: session.compactIdentity,
            owner: session.isOwnProfile(model: model),
            wholeLine: !dynamicTypeSize.isAccessibilitySize
        )
        return VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .leading) {
                Button { close() } label: {
                    Image(systemName: "xmark")
                        .font(.system(size: 16, weight: .semibold))
                        .frame(width: 44, height: 44)
                        .contentShape(.circle)
                }
                .buttonStyle(.plain)
                .foregroundStyle(.white)
                .padding(.leading, Spacing.s6)
                .opacity(shown ? 1 : 0)
                .accessibilityLabel("Close")
                .accessibilityIdentifier("identity-card-close")
                // The pill's lines where the pill drew them, whatever the
                // card's width: its leading edge moves left, they don't.
                LibraryIdentityPillLabel(handle: "@\(session.username)", subtitle: subtitle, pulses: session.overviewError == nil)
                    .padding(.leading, pill.minX - card.minX)
                    .snapshotFramePrefix("card-")
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(.isHeader)
            }
            .frame(height: LibraryIdentityPillLabel.height)

            ScrollView {
                LibraryMenuPages(
                    session: session,
                    facts: LibraryMenuFacts(counts: session.library?.counts),
                    signedIn: model.phase == .signedIn
                ) { destination in
                    navigation.select(destination)
                    close()
                }
                .padding([.horizontal, .bottom], Spacing.s12)
                .padding(.top, Spacing.s8)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .opacity(shown ? 1 : 0)
        }
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .recordsSnapshotFrame("identity-card")
    }

    /// Shrinks back into the pill, then goes.
    private func close() {
        guard !closing else { return }
        closing = true
        withAnimation(reduceMotion ? .easeOut(duration: 0.2) : Self.motion) {
            open = false
        } completion: {
            onClosed()
        }
    }
}
