import SwiftUI

/// Height behaviour of `ClosedBottomCard` on Closed Duo.
enum ClosedBottomCardSizing: Equatable, Sendable {
    /// Hugs its content height up to the screen's max height (Synopsis, Remote).
    case fit
    /// Starts at ~52% height and drags between medium and full height (Cast & crew).
    case expandable
    /// Opens at full available height (Episode, Settings).
    case large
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
    let item: Item?
    let sizing: (Item) -> ClosedBottomCardSizing
    var lightSurface: (Item) -> Bool = { _ in false }
    /// Whether the grabber and swipe-down-to-dismiss gesture are enabled for
    /// `item`.
    var allowsDragDismiss: (Item) -> Bool = { _ in true }
    /// When true, `content` extends under the grabber to the card's top edge
    /// (for full-bleed backdrop cards like Episode) instead of sitting below a
    /// solid grabber strip.
    var overlayGrabber: (Item) -> Bool = { _ in false }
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
    @State private var expanded = false
    @State private var dragOffset: CGFloat = 0

    var body: some View {
        GeometryReader { proxy in
            let maxHeight = max(240, proxy.size.height - Spacing.s12 - Spacing.s8)
            let mediumHeight = max(280, proxy.size.height * 0.52)
            let scrimOpacity = 0.28 * max(0, 1 - Double(max(0, dragOffset) / 260))

            ZStack(alignment: .bottom) {
                if item != nil {
                    // Hidden from VoiceOver so the leading Close button is the
                    // sheet's sole "Close" control (matching native UIKit
                    // sheets, while `.accessibilityAction(.escape)` covers the
                    // scrub gesture). Fades in place, never slides.
                    Color.black.opacity(scrimOpacity)
                        .ignoresSafeArea()
                        .contentShape(.rect)
                        .onTapGesture { onClose() }
                        .accessibilityHidden(true)
                        .transition(.opacity)
                        .zIndex(0)
                }

                if let item {
                    let shape = RoundedRectangle(cornerRadius: 34)
                    let isLight = lightSurface(item)
                    let itemSizing = sizing(item)
                    let dragEnabled = allowsDragDismiss(item)
                    let grabberOverlaid = overlayGrabber(item)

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
                    .background { background(item, expanded) }
                    .overlay {
                        shape.strokeBorder(isLight ? Color.rkLine : .white.opacity(0.18), lineWidth: 0.5)
                            .allowsHitTesting(false)
                    }
                    .clipShape(shape)
                    .shadow(color: .black.opacity(0.36), radius: 24, y: 10)
                    .offset(y: max(0, dragOffset))
                    .padding(.leading, Spacing.s8)
                    .padding(.trailing, trailingPadding)
                    .padding(.bottom, Spacing.s8)
                    .modifier(HorizontalSafeAreaBypass(enabled: trailingBarInset != nil))
                    .environment(\.colorScheme, isLight ? .light : .dark)
                    .animation(reduceMotion ? .none : .snappy(duration: 0.28), value: expanded)
                    .accessibilityAddTraits(.isModal)
                    .accessibilityAction(.escape) { onClose() }
                    .transition(reduceMotion ? .opacity : .move(edge: .bottom))
                    .zIndex(1)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        }
        // Extend to the physical bottom edge (matching native sheets and the
        // right vertical glass tab bar pill, 8 pt above the display bezel).
        .ignoresSafeArea(.container, edges: .bottom)
        .allowsHitTesting(item != nil)
        .onChange(of: item) { _, next in
            if next != nil {
                expanded = false
                dragOffset = 0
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
            .frame(height: expanded ? maxHeight : mediumHeight)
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
        DragGesture(minimumDistance: 8)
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
        if dy > 0 {
            dragOffset = dy
        } else if sizing == .expandable && !expanded && dy < -30 {
            expanded = true
        }
    }

    private func handleDragEnded(dy: CGFloat, predicted: CGFloat, sizing: ClosedBottomCardSizing) {
        if sizing == .expandable && expanded && (dy > 80 || predicted > 160) {
            expanded = false
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) { dragOffset = 0 }
        } else if dy > 90 || predicted > 180 {
            onClose()
        } else if sizing == .expandable && !expanded && (dy < -50 || predicted < -120) {
            expanded = true
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) { dragOffset = 0 }
        } else {
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) { dragOffset = 0 }
        }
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

private struct HorizontalSafeAreaBypass: ViewModifier {
    let enabled: Bool

    func body(content: Content) -> some View {
        if enabled {
            content.ignoresSafeArea(.container, edges: .horizontal)
        } else {
            content
        }
    }
}

/// Standard dark glass panel background for `ClosedBottomCard` and
/// `SeriesInspector`, honouring Reduce Transparency.
struct PanelMaterialFill: View {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        if reduceTransparency {
            Color(.sRGB, red: 42 / 255, green: 47 / 255, blue: 48 / 255)
        } else {
            Rectangle().fill(.regularMaterial)
        }
    }
}

/// Native iOS 27 Liquid Glass card fill for short floating cards, honouring
/// Reduce Transparency.
struct CardLiquidGlassFill: View {
    var cornerRadius: CGFloat = 34
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        if reduceTransparency {
            Color(.sRGB, red: 42 / 255, green: 47 / 255, blue: 48 / 255)
        } else {
            Color.clear
                .glassEffect(.regular, in: RoundedRectangle(cornerRadius: cornerRadius))
        }
    }
}

/// Shared bar-clearing full-modal overlay for wide/landscape iPhone Duo
/// layouts (`HomeScreen` and `SeriesInspector`). Kept continuously mounted and
/// driven by `item` so scrim and scale/opacity transitions animate in and out
/// cleanly without UIKit `.sheet` width limits.
struct WideModalOverlay<Item: Equatable, Content: View, Background: View>: View {
    let item: Item?
    var cornerRadius: CGFloat = 34
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let onClose: () -> Void
    @ViewBuilder let content: (Item) -> Content
    @ViewBuilder let background: (Item) -> Background

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius)

        ZStack {
            if item != nil {
                Color.black.opacity(0.36)
                    .ignoresSafeArea()
                    .contentShape(.rect)
                    .onTapGesture { onClose() }
                    .accessibilityHidden(true)
                    .transition(.opacity)
                    .zIndex(0)
            }

            if let item {
                content(item)
                    .background { background(item) }
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.18), lineWidth: 0.5)
                            .allowsHitTesting(false)
                    }
                    .clipShape(shape)
                    .shadow(color: .black.opacity(0.42), radius: 28, y: 12)
                    .padding(.vertical, Spacing.s8)
                    .padding(.leading, max(Spacing.s8, leadingBarInset + Spacing.s8))
                    .padding(.trailing, max(Spacing.s8, trailingBarInset + Spacing.s8))
                    .modifier(HorizontalSafeAreaBypass(enabled: leadingBarInset > 0 || trailingBarInset > 0))
                    .accessibilityAddTraits(.isModal)
                    .accessibilityAction(.escape) { onClose() }
                    .transition(
                        reduceMotion
                            ? .opacity
                            : .scale(scale: 0.96).combined(with: .opacity)
                    )
                    .zIndex(1)
            }
        }
        .ignoresSafeArea(.container, edges: .bottom)
        .allowsHitTesting(item != nil)
    }
}
