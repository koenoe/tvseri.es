import SwiftUI

/// Height behaviour of `ClosedBottomCard` on Closed Duo.
nonisolated enum ClosedBottomCardSizing: Equatable, Sendable {
    /// Hugs its content height up to the screen's max height (Synopsis, Remote).
    case fit
    /// Starts at ~52% height and drags between medium and full height (Cast & crew).
    case expandable
    /// Opens at full available height (Episode, Settings).
    case large
}

/// How one overlay sits in the closed card: its height behaviour, its
/// surface (the Remote's white or glass) and its grabber.
nonisolated struct ClosedCardStyle: Equatable, Sendable {
    var sizing: ClosedBottomCardSizing
    /// The Remote's white surface: a dark grabber, light colour scheme.
    var lightSurface = false
    /// Content runs under the grabber to the card's top edge (full-bleed
    /// cards: Episode, Watch history) instead of below a grabber strip.
    var overlayGrabber = false
    /// The grabber and swipe-down-to-dismiss.
    var allowsDragDismiss = true
    /// What covers the whole screen from inside the card may run past its
    /// edges (Settings' opened pass): the content cuts itself at them
    /// (`cardBleed`).
    var bleeds = false
}

/// Resolution of a release gesture on a `ClosedBottomCard`.
nonisolated enum ClosedCardDragOutcome: Equatable, Sendable {
    case dismiss
    case collapseToMedium
    case expandToLarge
    case snapBack
}

/// Pure drag physics and detent decisions for `ClosedBottomCard`.
nonisolated enum ClosedCardDragMath {
    static func outcome(
        dy: CGFloat,
        predicted: CGFloat,
        sizing: ClosedBottomCardSizing,
        expanded: Bool
    ) -> ClosedCardDragOutcome {
        if sizing == .expandable && expanded {
            if dy > 200 || predicted > 420 {
                return .dismiss
            }
            if dy > 80 || predicted > 160 {
                return .collapseToMedium
            }
            return .snapBack
        }
        if dy > 90 || predicted > 180 {
            return .dismiss
        }
        if sizing == .expandable && !expanded && (dy < -44 || predicted < -110) {
            return .expandToLarge
        }
        return .snapBack
    }

    /// Smooth drag offset during finger tracking: downward tracks 1:1; upward
    /// on a collapsed `.expandable` card gives gentle rubber-band feedback
    /// without re-laying out the card's `ScrollView` mid-drag.
    static func liveOffset(
        dy: CGFloat,
        sizing: ClosedBottomCardSizing,
        expanded: Bool
    ) -> CGFloat {
        if dy > 0 { return dy }
        if sizing == .expandable && !expanded && dy < 0 {
            return max(-18, dy * 0.18)
        }
        return 0
    }
}

/// Per-frame drag translation isolated in an `@Observable` reference object so
/// 120 Hz tracking only updates the scrim opacity and card `.offset(y:)` leaf
/// wrappers without re-evaluating `ClosedBottomCard.body` or its `ScrollView`.
@MainActor
@Observable
final class ClosedCardMotion {
    var dragOffset: CGFloat = 0
}

/// The app's one bar-clearing bottom sheet on Closed Duo (`pose == .closed`):
/// a floating rounded-34 card inset 8 pt from the display edges and clear of
/// the right vertical tab bar, with tap-outside scrim, grabber, and swipe-down
/// dismiss (plus optional medium ↔ large drag expansion). Shared by Synopsis,
/// Cast & crew, Remote, Episode, and Settings so every Closed Duo bottom sheet
/// behaves and looks consistent.
///
/// Hosted continuously with an optional `item` so the dim scrim (`.opacity`)
/// and sliding card (`.move(edge: .bottom)`) are direct conditional siblings
/// inside the same `ZStack` — the scrim fades smoothly in place and never
/// slides with the card.
struct ClosedBottomCard<Item: Equatable, Header: View, Content: View, Background: View>: View {
    /// The strip the grabber takes over the content
    static var grabberHeight: CGFloat { Spacing.s8 + 5 + Spacing.s4 }

    let item: Item?
    let style: (Item) -> ClosedCardStyle
    /// When hosted outside a `TabView` (e.g. `ShellView`), pass the measured
    /// trailing bar inset so horizontal safe areas are applied once without
    /// double-counting. Leave `nil` when hosted inside a tab's content view
    /// whose safe area already clears the vertical bar.
    var trailingBarInset: CGFloat? = nil
    let onClose: () -> Void
    @ViewBuilder let header: (Item) -> Header
    @ViewBuilder let content: (Item, _ maxContentHeight: CGFloat) -> Content
    @ViewBuilder let background: (Item, _ expanded: Bool) -> Background

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.drawsSideBar) private var drawsSideBar
    @State private var expanded = false
    @State private var motion = ClosedCardMotion()

    var body: some View {
        GeometryReader { proxy in
            let maxHeight = max(240, proxy.size.height - Spacing.s12 - Spacing.s8)
            let mediumHeight = max(280, proxy.size.height * 0.52)

            ZStack(alignment: .bottom) {
                if item != nil {
                    // Hidden from VoiceOver so the leading Close button is the
                    // sheet's sole "Close" control (matching native UIKit
                    // sheets, while `.accessibilityAction(.escape)` covers the
                    // scrub gesture). Fades in place, never slides.
                    ClosedCardScrim(motion: motion, onClose: onClose)
                        .transition(.opacity)
                        .zIndex(0)
                }

                if let item {
                    let shape = RoundedRectangle(cornerRadius: 34)
                    let itemStyle = style(item)
                    let isLight = itemStyle.lightSurface
                    let itemSizing = itemStyle.sizing
                    let dragEnabled = itemStyle.allowsDragDismiss
                    let grabberOverlaid = itemStyle.overlayGrabber

                    ClosedCardDragTransform(motion: motion) {
                        cardBody(
                            item: item,
                            sizing: itemSizing,
                            lightSurface: isLight,
                            dragEnabled: dragEnabled,
                            grabberOverlaid: grabberOverlaid,
                            maxHeight: maxHeight,
                            mediumHeight: mediumHeight
                        )
                        .environment(\.closedCardDrag, dragEnabled ? ClosedCardDrag(
                            onChanged: { handleDragChanged($0, sizing: itemSizing) },
                            onEnded: { dy, predicted in handleDragEnded(dy: dy, predicted: predicted, sizing: itemSizing) },
                            onExpand: itemSizing == .expandable ? {
                                if !expanded {
                                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.28)) {
                                        expanded = true
                                    }
                                }
                            } : nil
                        ) : nil)
                        .environment(\.cardBleed, itemStyle.bleeds ? EdgeInsets(
                            top: windowSafeTop + Spacing.s12 + Self.grabberHeight,
                            leading: Spacing.s8,
                            bottom: Spacing.s8,
                            trailing: trailingPadding
                        ) : nil)
                        .modifier(ClosedCardEdge(shape: shape, line: isLight ? Color.rkLine : .white.opacity(0.12), bleeds: itemStyle.bleeds))
                        // The card's own frame, for the window tests.
                        .recordsSnapshotFrame("overlay-surface")
                        .background {
                            background(item, expanded)
                                .clipShape(shape)
                                .modifier(PassCardShadow())
                        }
                    }
                    .padding(.leading, Spacing.s8)
                    .padding(.trailing, trailingPadding)
                    .padding(.bottom, Spacing.s8)
                    .environment(\.colorScheme, isLight ? .light : .dark)
                    .animation(reduceMotion ? .none : .snappy(duration: 0.28), value: expanded)
                    .accessibilityAddTraits(.isModal)
                    .accessibilityAction(.escape) { onClose() }
                    .transition(reduceMotion ? .opacity : .move(edge: .bottom))
                    .zIndex(1)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
            .animation(reduceMotion ? .none : .snappy(duration: 0.28), value: item != nil)
        }
        // Extend to the physical bottom edge (matching native sheets and the
        // right vertical glass tab bar pill, 8 pt above the display bezel).
        // Inside a tab where the tab bar floats at the foot (an upright
        // iPhone other than the Duo) the bar draws over the tab's content,
        // so the card stays above it instead.
        .ignoresSafeArea(.container, edges: ignoredEdges)
        .allowsHitTesting(item != nil)
        .onChange(of: item) { _, next in
            if next != nil {
                expanded = false
                motion.dragOffset = 0
            }
        }
    }

    @ViewBuilder
    private func cardBody(
        item: Item,
        sizing: ClosedBottomCardSizing,
        lightSurface: Bool,
        dragEnabled: Bool,
        grabberOverlaid: Bool,
        maxHeight: CGFloat,
        mediumHeight: CGFloat
    ) -> some View {
        let maxContentHeight = max(160, maxHeight - 72)
        let drag = sheetDrag(for: sizing)
        switch sizing {
        case .fit:
            // `CappedHeightLayout` measures the card's natural content height
            // (with height proposal = nil) and caps it at `maxHeight` without
            // expanding shorter content like `.frame(maxHeight:)` does.
            CappedHeightLayout(maxHeight: maxHeight) {
                if grabberOverlaid {
                    // The welcome's series card: no header and the grabber
                    // over its art, so its content may take the whole height.
                    ZStack(alignment: .top) {
                        content(item, max(160, maxHeight))
                        if dragEnabled {
                            grabber(lightSurface: lightSurface)
                                .gesture(drag)
                        }
                    }
                } else {
                    VStack(spacing: 0) {
                        if dragEnabled {
                            grabber(lightSurface: lightSurface)
                                .gesture(drag)
                        }
                        header(item)
                            .contentShape(.rect)
                            .modifier(OptionalDragGesture(enabled: dragEnabled, gesture: drag))
                        content(item, maxContentHeight)
                    }
                }
            }
        case .expandable:
            Group {
                if grabberOverlaid {
                    ZStack(alignment: .top) {
                        content(item, maxContentHeight)
                        if dragEnabled {
                            grabber(lightSurface: lightSurface)
                                .gesture(drag)
                        }
                    }
                } else {
                    VStack(spacing: 0) {
                        if dragEnabled {
                            grabber(lightSurface: lightSurface)
                                .gesture(drag)
                        }
                        header(item)
                            .contentShape(.rect)
                            .modifier(OptionalDragGesture(enabled: dragEnabled, gesture: drag))
                        content(item, maxContentHeight)
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: expanded ? maxHeight : mediumHeight, alignment: .top)
        case .large:
            if grabberOverlaid {
                ZStack(alignment: .top) {
                    content(item, maxContentHeight)
                    if dragEnabled {
                        grabber(lightSurface: lightSurface)
                            .gesture(drag)
                    }
                }
                .frame(maxWidth: .infinity)
                .frame(height: maxHeight)
            } else {
                VStack(spacing: 0) {
                    if dragEnabled {
                        grabber(lightSurface: lightSurface)
                            .gesture(drag)
                    }
                    header(item)
                        .contentShape(.rect)
                        .modifier(OptionalDragGesture(enabled: dragEnabled, gesture: drag))
                    content(item, maxContentHeight)
                }
                .frame(maxWidth: .infinity)
                .frame(height: maxHeight)
            }
        }
    }

    /// The foot (above), and the sides when the bar's room is known (the
    /// shell's measure) or there's no bar to clear: the card is then the
    /// window's width less its margins. On this always-mounted layer, not
    /// the card, so the card is measured at the width it's drawn at: on the
    /// card, its fitted height was measured a bar's width narrow, and the
    /// wider content left the welcome's card 22 short of its foot (16 Dec).
    private var ignoredEdges: Edge.Set {
        var edges: Edge.Set = keepsClearOfFootBar ? [] : .bottom
        if trailingBarInset != nil || !drawsSideBar {
            edges.formUnion(.horizontal)
        }
        return edges
    }

    private var keepsClearOfFootBar: Bool {
        trailingBarInset == nil && pose.tabBarAtFoot(windowSafeTop: windowSafeTop)
    }

    private var trailingPadding: CGFloat {
        guard let trailingBarInset else { return Spacing.s8 }
        return max(Spacing.s8, trailingBarInset + Spacing.s8)
    }

    private func grabber(lightSurface: Bool) -> some View {
        Capsule()
            .fill(lightSurface ? Color.black.opacity(0.2) : Color.white.opacity(0.3))
            .frame(width: 36, height: 5)
            .padding(.top, Spacing.s8)
            .padding(.bottom, Spacing.s4)
            .frame(maxWidth: .infinity)
            .contentShape(.rect)
            .accessibilityHidden(true)
    }

    private func sheetDrag(for sizing: ClosedBottomCardSizing) -> some Gesture {
        DragGesture(minimumDistance: 8, coordinateSpace: .global)
            .onChanged { value in
                handleDragChanged(value.translation.height, sizing: sizing)
            }
            .onEnded { value in
                handleDragEnded(
                    dy: value.translation.height,
                    predicted: value.predictedEndTranslation.height,
                    sizing: sizing
                )
            }
    }

    private func handleDragChanged(_ dy: CGFloat, sizing: ClosedBottomCardSizing) {
        motion.dragOffset = ClosedCardDragMath.liveOffset(
            dy: dy,
            sizing: sizing,
            expanded: expanded
        )
    }

    private func handleDragEnded(dy: CGFloat, predicted: CGFloat, sizing: ClosedBottomCardSizing) {
        switch ClosedCardDragMath.outcome(
            dy: dy,
            predicted: predicted,
            sizing: sizing,
            expanded: expanded
        ) {
        case .dismiss:
            onClose()
        case .collapseToMedium:
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.28)) {
                expanded = false
                motion.dragOffset = 0
            }
        case .expandToLarge:
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.28)) {
                expanded = true
                motion.dragOffset = 0
            }
        case .snapBack:
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                motion.dragOffset = 0
            }
        }
    }
}

/// The card cut at its shape under a hairline; one that bleeds cuts itself,
/// and the hairline stays under what covers the screen.
private struct ClosedCardEdge: ViewModifier {
    let shape: RoundedRectangle
    let line: Color
    let bleeds: Bool

    func body(content: Content) -> some View {
        if bleeds {
            content.background { hairline }
        } else {
            content.overlay { hairline }.clipShape(shape)
        }
    }

    private var hairline: some View {
        shape.strokeBorder(line, lineWidth: 0.5).allowsHitTesting(false)
    }
}

private struct ClosedCardScrim: View {
    let motion: ClosedCardMotion
    let onClose: () -> Void

    @Environment(PassBackdrop.self) private var backdrop: PassBackdrop?

    var body: some View {
        // An opened pass's ground beside the card isn't dimmed either
        let given = 1 - (backdrop?.openness ?? 0)
        let scrimOpacity = 0.28 * max(0, 1 - Double(max(0, motion.dragOffset) / 260)) * given
        DismissScrim(opacity: scrimOpacity, onClose: onClose)
    }
}

private struct ClosedCardDragTransform<Content: View>: View {
    let motion: ClosedCardMotion
    @ViewBuilder let content: () -> Content

    var body: some View {
        content()
            .offset(y: motion.dragOffset)
    }
}

extension View {
    /// Attaches global-space swipe-to-dismiss/expand on a card header when hosted
    /// inside `ClosedBottomCard` (`closedCardDrag != nil`). Global coordinate
    /// space prevents the offset feedback jitter caused by `.local` drags.
    /// Switched off without one, never left out: a header that gains or
    /// loses its gesture would be built again, glass and all.
    func closedCardHeaderDrag(_ drag: ClosedCardDrag?) -> some View {
        simultaneousGesture(
            DragGesture(minimumDistance: 8, coordinateSpace: .global)
                .onChanged { value in
                    drag?.onChanged(value.translation.height)
                }
                .onEnded { value in
                    drag?.onEnded(value.translation.height, value.predictedEndTranslation.height)
                },
            isEnabled: drag != nil
        )
    }
}

/// Callbacks injected by `ClosedBottomCard` so full-bleed cards (like Episode)
/// can attach swipe-down dismissal to their own header bar without interfering
/// with scrollable body regions below.
struct ClosedCardDrag {
    let onChanged: (CGFloat) -> Void
    let onEnded: (_ dy: CGFloat, _ predicted: CGFloat) -> Void
    var onExpand: (() -> Void)? = nil
}

extension EnvironmentValues {
    @Entry var closedCardDrag: ClosedCardDrag?
}

/// Measures its child at its natural (unconstrained) height for the proposed
/// width, then caps the returned height at `maxHeight`. Unlike SwiftUI's
/// `.frame(maxHeight:)`, this never stretches a short child to fill `maxHeight`.
struct CappedHeightLayout: Layout {
    let maxHeight: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let subview = subviews.first else { return .zero }
        let width = proposal.width
        let natural = subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
        let fittedWidth = width ?? natural.width
        return CGSize(width: fittedWidth, height: min(natural.height, maxHeight))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let subview = subviews.first else { return }
        subview.place(
            at: bounds.origin,
            proposal: ProposedViewSize(width: bounds.width, height: bounds.height)
        )
    }
}

private struct OptionalDragGesture<G: Gesture>: ViewModifier {
    let enabled: Bool
    let gesture: G

    func body(content: Content) -> some View {
        if enabled {
            content.gesture(gesture)
        } else {
            content
        }
    }
}

struct HorizontalSafeAreaBypass: ViewModifier {
    let enabled: Bool

    func body(content: Content) -> some View {
        if enabled {
            content.ignoresSafeArea(.container, edges: .horizontal)
        } else {
            content
        }
    }
}

/// How dark a glass fill reads: the system's own, or `dense`, one layer of
/// the ground over it, for Settings alone (owner, 16 Dec: "very dark liquid
/// glass for settings only"; its dense rows of cards sat over Home's art,
/// which the plain glass let through). The art behind still shifts it a
/// little, as glass does. Reduce Transparency: the system's glass goes
/// solid on its own and the layer stays.
enum GlassTint {
    case clear
    case dense

    /// The ground's layer over the glass; none at all for the system's
    /// own, so every other glass card draws as it did before
    fileprivate var ground: Double? {
        switch self {
        case .clear: nil
        case .dense: 0.9
        }
    }
}

/// Genuine iOS 27 Liquid Glass panel fill for Open Wide `SeriesWidePanels`.
struct PanelMaterialFill: View {
    var tint: GlassTint = .clear

    var body: some View {
        Color.clear
            .glassEffect(.regular, in: .rect)
            .overlay {
                if let ground = tint.ground { Color(.ground).opacity(ground) }
            }
    }
}

/// Native iOS 27 Liquid Glass card fill for Closed Duo `ClosedBottomCard` modals.
struct CardLiquidGlassFill: View {
    var cornerRadius: CGFloat = 34
    var tint: GlassTint = .clear

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius)
        Color.clear
            .glassEffect(.regular, in: shape)
            .overlay {
                if let ground = tint.ground { shape.fill(Color(.ground).opacity(ground)) }
            }
    }
}
