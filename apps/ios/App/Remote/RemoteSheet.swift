import Core
import SwiftUI

/// The Remote as a sheet held tall (closed uses `ClosedBottomCard`; open wide
/// uses `RemotePopoverOverlay`): the web's white Remote, key for key, hugging
/// its keys at one measured detent.
struct RemoteSheet: View {
    let series: Series
    var page: SeriesPage? = nil
    var toast: ToastCenter? = nil
    var onOpenHistory: (() -> Void)? = nil

    @Environment(\.dismiss) private var dismiss
    @State private var height = RemoteMetrics.sheetEstimate

    var body: some View {
        NavigationStack {
            ScrollView {
                RemoteContent(
                    series: series,
                    page: page,
                    toast: toast,
                    onOpenHistory: onOpenHistory,
                    onClose: { dismiss() }
                )
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s16)
            }
            .scrollBounceBehavior(.basedOnSize)
            .onScrollGeometryChange(for: CGFloat.self) { geometry in
                (geometry.contentSize.height + geometry.contentInsets.top).rounded(.up)
            } action: { _, measured in
                height = measured
            }
            .navigationTitle(series.title)
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose { dismiss() }
            }
        }
        .environment(\.remoteDensity, .sheet)
        .environment(\.colorScheme, .light)
        .tint(Color(.ink))
        .presentationBackground(.white)
        .presentationDetents([.height(height)])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
        .overlay {
            if let toast {
                ToastOverlay(center: toast)
            }
        }
    }
}

/// The Remote's keys, signed out or signed in.
struct RemoteContent: View {
    let series: Series
    var page: SeriesPage? = nil
    var toast: ToastCenter? = nil
    var onOpenHistory: (() -> Void)? = nil
    var onClose: (() -> Void)? = nil

    var body: some View {
        RemoteKeys(
            page: page,
            toast: toast,
            onOpenHistory: onOpenHistory,
            onClose: onClose
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(.remoteTitle(series.title)))
    }
}

/// Shared Closed Duo Remote card host (leading Close `×`, centred title,
/// key-hugging `CappedHeightLayout + ViewThatFits`, `.compactSheet` density)
/// used by both `HomeScreen` and `SeriesInspector`.
struct ClosedRemoteCard<Item: Equatable>: View {
    let item: Item?
    let title: (Item) -> String
    let series: (Item) -> Series
    var page: (Item) -> SeriesPage? = { _ in nil }
    var toast: ToastCenter? = nil
    var onOpenHistory: ((Item) -> Void)? = nil
    let onClose: () -> Void

    var body: some View {
        ClosedBottomCard(
            item: item,
            sizing: { _ in .fit },
            lightSurface: { _ in true },
            overlayGrabber: { _ in false },
            onClose: onClose
        ) { target in
            ZStack {
                Text(title(target))
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(Color.rkText)
                    .lineLimit(1)
                    .padding(.horizontal, 68)

                HStack {
                    CloseCircleButton(surface: .lightCard, action: onClose)
                    Spacer(minLength: 0)
                }
                .padding(.leading, Spacing.s16)
            }
            .frame(height: 56)
        } content: { target, maxHeight in
            let keys = RemoteContent(
                series: series(target),
                page: page(target),
                toast: toast,
                onOpenHistory: onOpenHistory.map { open in { open(target) } },
                onClose: onClose
            )
            .padding(.horizontal, Spacing.s16)
            .padding(.top, Spacing.s4)
            .padding(.bottom, Spacing.s20)
            .environment(\.remoteDensity, .compactSheet)
            .tint(Color(.ink))

            CappedHeightLayout(maxHeight: maxHeight) {
                ViewThatFits(in: .vertical) {
                    keys
                    ScrollView {
                        keys
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                }
            }
        } background: { _, _ in
            Color.white
        }
    }
}

/// Computed container-local placement and morph transition anchor for
/// `RemotePopoverOverlay`. Supports both right-edge toolbar buttons (vertical
/// bar Chrome) and in-content `⋯` buttons (e.g. `UpNextCard` / `InProgressRow`).
nonisolated struct RemotePopoverPlacement: Equatable {
    let cardOrigin: CGPoint
    let anchor: UnitPoint
    let pull: CGSize

    static func resolve(
        container: CGRect,
        anchorFrame: CGRect,
        cardWidth: CGFloat,
        cardHeight: CGFloat
    ) -> RemotePopoverPlacement {
        let isToolbarAnchor = anchorFrame.isEmpty || anchorFrame.midX >= container.maxX - 8
        if isToolbarAnchor {
            return resolveToolbarAnchor(
                container: container,
                anchorFrame: anchorFrame,
                cardWidth: cardWidth,
                cardHeight: cardHeight
            )
        }
        return resolveContentAnchor(
            container: container,
            anchorFrame: anchorFrame,
            cardWidth: cardWidth,
            cardHeight: cardHeight
        )
    }

    private static func resolveToolbarAnchor(
        container: CGRect,
        anchorFrame: CGRect,
        cardWidth: CGFloat,
        cardHeight: CGFloat
    ) -> RemotePopoverPlacement {
        let x = max(Spacing.s12, container.width - cardWidth - Spacing.s12)
        let buttonMidY = anchorFrame.isEmpty
            ? container.height * 0.46
            : anchorFrame.midY - container.minY
        let maxTop = max(Spacing.s12, container.height - cardHeight - Spacing.s16)
        let y = min(max(Spacing.s12, buttonMidY - cardHeight / 2), maxTop)

        let anchorY: CGFloat = if cardHeight > 0 {
            min(max((buttonMidY - y) / cardHeight, 0.08), 0.92)
        } else {
            0.5
        }

        let pullX: CGFloat
        if anchorFrame.isEmpty {
            pullX = 48
        } else {
            let cardMaxX = container.maxX - Spacing.s12
            let collapsedHalfWidth = (cardWidth * RemoteMorphTransition.scaleX) / 2
            let raw = anchorFrame.midX - (cardMaxX - collapsedHalfWidth)
            pullX = min(max(raw, 24), 84)
        }

        let pullY: CGFloat
        if anchorFrame.isEmpty || cardHeight <= 0 {
            pullY = 0
        } else {
            let anchorPointY = y + cardHeight * anchorY
            pullY = min(max(buttonMidY - anchorPointY, -48), 48)
        }

        return RemotePopoverPlacement(
            cardOrigin: CGPoint(x: x, y: y),
            anchor: UnitPoint(x: 1, y: anchorY),
            pull: CGSize(width: pullX, height: pullY)
        )
    }

    private static func resolveContentAnchor(
        container: CGRect,
        anchorFrame: CGRect,
        cardWidth: CGFloat,
        cardHeight: CGFloat
    ) -> RemotePopoverPlacement {
        let buttonLocalX = anchorFrame.midX - container.minX
        let buttonLocalY = anchorFrame.midY - container.minY

        let minX = Spacing.s12
        let maxX = max(minX, container.width - cardWidth - Spacing.s12)
        let idealX = (anchorFrame.maxX - container.minX) - cardWidth
        let x = min(max(minX, idealX), maxX)

        let minTop = Spacing.s12
        let maxTop = max(minTop, container.height - cardHeight - Spacing.s16)
        let belowY = (anchorFrame.maxY - container.minY) + Spacing.s8
        let aboveY = (anchorFrame.minY - container.minY) - Spacing.s8 - cardHeight

        let y: CGFloat = if belowY <= maxTop {
            max(minTop, belowY)
        } else if aboveY >= minTop {
            min(aboveY, maxTop)
        } else {
            min(max(minTop, buttonLocalY - cardHeight / 2), maxTop)
        }

        let anchorX: CGFloat = if cardWidth > 0 {
            min(max((buttonLocalX - x) / cardWidth, 0.08), 0.92)
        } else {
            0.85
        }
        let anchorY: CGFloat = if cardHeight > 0 {
            min(max((buttonLocalY - y) / cardHeight, 0.04), 0.96)
        } else {
            0.1
        }

        let anchorPointX = x + cardWidth * anchorX
        let anchorPointY = y + cardHeight * anchorY
        let pullX = min(max(buttonLocalX - anchorPointX, -64), 64)
        let pullY = min(max(buttonLocalY - anchorPointY, -64), 64)

        return RemotePopoverPlacement(
            cardOrigin: CGPoint(x: x, y: y),
            anchor: UnitPoint(x: anchorX, y: anchorY),
            pull: CGSize(width: pullX, height: pullY)
        )
    }
}

/// Open wide, the Remote opens beside the tapped `⋯` button (either the
/// right toolbar `⋯` or an in-content `⋯` such as Continue Watching) as a
/// floating 336 pt white card (`Show · Remote`, open wide; web's `RemotePanel`
/// popover): `r16`, 8 in, compact `popover` density, no title and no Close;
/// tapping outside or tapping `⋯` again morphs it straight back into the
/// button. Kept continuously mounted via `item` so insertion and removal morphs
/// always run cleanly.
struct RemotePopoverOverlay<Item: Equatable>: View {
    let item: Item?
    let series: (Item) -> Series
    var page: (Item) -> SeriesPage? = { _ in nil }
    var toast: ToastCenter? = nil
    var anchorFrame: (Item) -> CGRect = { _ in .zero }
    var onOpenHistory: ((Item) -> Void)? = nil
    let onClose: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var cardHeight: CGFloat = 240
    @State private var lastAnchorFrame: CGRect = .zero

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Spacing.s16)

        GeometryReader { proxy in
            let container = proxy.frame(in: .global)
            let maxCardHeight = max(220, proxy.size.height - Spacing.s12 - Spacing.s16)
            let cardWidth = min(RemoteMetrics.popoverWidth, max(240, proxy.size.width - Spacing.s24))
            let effectiveHeight = min(cardHeight, maxCardHeight)
            let resolvedAnchor = item.map(anchorFrame) ?? lastAnchorFrame
            let placement = RemotePopoverPlacement.resolve(
                container: container,
                anchorFrame: resolvedAnchor,
                cardWidth: cardWidth,
                cardHeight: effectiveHeight
            )
            let morph = RemoteMorphTransition(
                origin: placement.cardOrigin,
                anchor: placement.anchor,
                pullX: placement.pull.width,
                pullY: placement.pull.height,
                reduceMotion: reduceMotion
            )

            ZStack(alignment: .topLeading) {
                if item != nil {
                    Color.black.opacity(0.16)
                        .ignoresSafeArea()
                        .contentShape(.rect)
                        .onTapGesture { onClose() }
                        .accessibilityAddTraits(.isButton)
                        .accessibilityLabel(Text(.close))
                        .transition(.opacity)
                        .zIndex(0)
                }

                ZStack(alignment: .topLeading) {
                    if let item {
                        let content = RemoteContent(
                            series: series(item),
                            page: page(item),
                            toast: toast,
                            onOpenHistory: onOpenHistory.map { open in { open(item) } },
                            onClose: onClose
                        )
                        .padding(Spacing.s8)

                        // Never overflow the viewport in open landscape: hug content
                        // when it fits, cap at `maxCardHeight` and scroll inside if taller.
                        // One scroll view, measured once: a `ViewThatFits` built the
                        // content twice, so its state (the stop confirmation) could reset.
                        CappedHeightLayout(maxHeight: maxCardHeight) {
                            ScrollView {
                                content
                            }
                            .scrollIndicators(.hidden)
                            .scrollBounceBehavior(.basedOnSize)
                        }
                        .frame(width: cardWidth)
                        .background(.white, in: shape)
                        .overlay {
                            shape.strokeBorder(Color.rkLine, lineWidth: 1)
                                .allowsHitTesting(false)
                        }
                        .clipShape(shape)
                        .shadow(color: .black.opacity(0.32), radius: 24, y: 12)
                        .environment(\.remoteDensity, .popover)
                        .environment(\.colorScheme, .light)
                        .tint(Color(.ink))
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { cardHeight = $0 }
                        .transition(AnyTransition(morph))
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .zIndex(1)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .accessibilityAddTraits(item != nil ? .isModal : [])
            .accessibilityAction(.escape) { onClose() }
        }
        .allowsHitTesting(item != nil)
        .onChange(of: item) { _, next in
            if let next {
                lastAnchorFrame = anchorFrame(next)
            }
        }
    }
}

private struct RemoteMorphTransition: Transition {
    static let scaleX: CGFloat = 0.14
    static let scaleY: CGFloat = 0.18

    let origin: CGPoint
    let anchor: UnitPoint
    let pullX: CGFloat
    let pullY: CGFloat
    let reduceMotion: Bool

    func body(content: Content, phase: TransitionPhase) -> some View {
        let active = phase.isIdentity
        content
            .scaleEffect(
                x: (active || reduceMotion) ? 1 : Self.scaleX,
                y: (active || reduceMotion) ? 1 : Self.scaleY,
                anchor: anchor
            )
            .offset(
                x: origin.x + ((active || reduceMotion) ? 0 : pullX),
                y: origin.y + ((active || reduceMotion) ? 0 : pullY)
            )
            .opacity(active ? 1 : 0)
    }
}
