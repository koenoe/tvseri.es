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

/// Open wide, the Remote opens beside the bar's ⋯ as a floating 336 pt white
/// card (`Show · Remote`, open wide; web's `RemotePanel` popover): `r16`, 8 in,
/// compact `popover` density (88 pt keys, 112 × 63 still, `r8` corners), no
/// title and no Close; tapping outside or tapping ⋯ again morphs it straight
/// back into the ⋯ button.
struct RemotePopoverOverlay: View {
    let series: Series
    var page: SeriesPage? = nil
    var toast: ToastCenter? = nil
    let isPresented: Bool
    var anchorFrame: CGRect = .zero
    var onOpenHistory: (() -> Void)? = nil
    let onClose: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var cardHeight: CGFloat = 200

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Spacing.s16)

        GeometryReader { proxy in
            let container = proxy.frame(in: .global)
            let topOffset = resolvedTop(in: container)
            let anchorY = resolvedAnchorY(topOffset: topOffset, containerMinY: container.minY)
            let pullX = resolvedPullX(in: container)
            let pullY = resolvedPullY(topOffset: topOffset, anchorY: anchorY, containerMinY: container.minY)
            let morph = RemoteMorphTransition(
                anchor: UnitPoint(x: 1, y: anchorY),
                pullX: pullX,
                pullY: pullY
            )

            ZStack(alignment: .topTrailing) {
                if isPresented {
                    Color.black.opacity(0.16)
                        .ignoresSafeArea()
                        .contentShape(.rect)
                        .onTapGesture { onClose() }
                        .accessibilityHidden(true)
                        .transition(.opacity)
                        .zIndex(0)
                }

                ZStack(alignment: .topTrailing) {
                    if isPresented {
                        RemoteContent(
                            series: series,
                            page: page,
                            toast: toast,
                            onOpenHistory: onOpenHistory,
                            onClose: onClose
                        )
                        .padding(Spacing.s8)
                        .frame(width: RemoteMetrics.popoverWidth)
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
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { onClose() }
                        .transition(reduceMotion ? AnyTransition.opacity : AnyTransition(morph))
                    }
                }
                .padding(.top, topOffset)
                .padding(.trailing, Spacing.s12)
                .zIndex(1)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
        }
        .allowsHitTesting(isPresented)
    }

    private func resolvedTop(in container: CGRect) -> CGFloat {
        let buttonMidY = anchorFrame.isEmpty
            ? container.height * 0.46
            : anchorFrame.midY - container.minY
        let ideal = buttonMidY - cardHeight / 2
        let maxTop = max(Spacing.s12, container.height - cardHeight - Spacing.s16)
        return min(max(Spacing.s12, ideal), maxTop)
    }

    private func resolvedAnchorY(topOffset: CGFloat, containerMinY: CGFloat) -> CGFloat {
        guard cardHeight > 0 else { return 0.5 }
        let buttonY = anchorFrame.isEmpty
            ? topOffset + cardHeight / 2
            : anchorFrame.midY - containerMinY
        let fraction = (buttonY - topOffset) / cardHeight
        return min(max(fraction, 0.08), 0.92)
    }

    private func resolvedPullX(in container: CGRect) -> CGFloat {
        guard !anchorFrame.isEmpty else { return 48 }
        let cardMaxX = container.maxX - Spacing.s12
        let collapsedHalfWidth = (RemoteMetrics.popoverWidth * RemoteMorphTransition.scaleX) / 2
        let raw = anchorFrame.midX - (cardMaxX - collapsedHalfWidth)
        return min(max(raw, 24), 84)
    }

    private func resolvedPullY(topOffset: CGFloat, anchorY: CGFloat, containerMinY: CGFloat) -> CGFloat {
        guard !anchorFrame.isEmpty, cardHeight > 0 else { return 0 }
        let buttonY = anchorFrame.midY - containerMinY
        let anchorPointY = topOffset + cardHeight * anchorY
        return min(max(buttonY - anchorPointY, -48), 48)
    }
}

private struct RemoteMorphTransition: Transition {
    static let scaleX: CGFloat = 0.14
    static let scaleY: CGFloat = 0.18

    let anchor: UnitPoint
    let pullX: CGFloat
    let pullY: CGFloat

    func body(content: Content, phase: TransitionPhase) -> some View {
        let active = phase.isIdentity
        content
            .scaleEffect(
                x: active ? 1 : Self.scaleX,
                y: active ? 1 : Self.scaleY,
                anchor: anchor
            )
            .offset(x: active ? 0 : pullX, y: active ? 0 : pullY)
            .opacity(active ? 1 : 0)
    }
}
