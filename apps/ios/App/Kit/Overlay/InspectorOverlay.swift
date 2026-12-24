import SwiftUI

/// Open wide, the inspector (DESIGN.md, Sheets): the pane right of the fold
/// to the trailing display edge, on the `panel` surface with its header,
/// over a dimmed page that a tap or a swipe right closes. One piece for
/// every page's inspector (a series' cast and synopsis, a person's biography
/// and awards); the page says what it holds.
struct InspectorOverlay<Item: Equatable, Content: View>: View {
    let item: Item?
    let title: (Item) -> String
    var subtitle: (Item) -> String? = { _ in nil }
    /// Items the web shows in a `SideSheet` (its `title-2` title).
    var sideSheet: (Item) -> Bool = { _ in false }
    let onClose: () -> Void
    @ViewBuilder let content: (Item) -> Content

    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var drag = OverlayDrag()
    @GestureState private var isDragging = false

    var body: some View {
        ZStack {
            if item != nil {
                // Dims the page left of the inspector and blocks it; a tap closes.
                let scrimOpacity = 0.28 * max(0, 1 - Double(max(0, drag.offset) / 300))
                DismissScrim(opacity: scrimOpacity, onClose: onClose)
                    .transition(.opacity)
                    .zIndex(0)
            }

            if let item {
                inspector(item)
                    .zIndex(1)
            }
        }
        .onChange(of: item) { _, next in
            if next != nil {
                drag.putBack()
            }
        }
        .onChange(of: isDragging) { _, isDragging in
            if !isDragging { drag.gestureStopped(.snappy(duration: 0.25)) }
        }
    }

    private func inspector(_ item: Item) -> some View {
        HStack(spacing: 0) {
            Color.clear
                .frame(width: leftClearance)
                .allowsHitTesting(false)
            panel(item)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .offset(x: max(0, drag.offset))
                .simultaneousGesture(rightSwipe)
        }
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape) { onClose() }
        .transition(reduceMotion ? .opacity : .move(edge: .trailing))
    }

    /// Horizontal-only swipe right to dismiss, leaving vertical scrolling
    /// inside the inspector alone.
    private var rightSwipe: some Gesture {
        DragGesture(minimumDistance: 16, coordinateSpace: .global)
            .updating($isDragging) { _, isDragging, _ in isDragging = true }
            .onChanged { value in
                let dx = value.translation.width
                let dy = abs(value.translation.height)
                guard drag.isHeld || (dx > 20 && dx > dy * 1.6) else { return }
                drag.pull(to: max(0, dx))
            }
            .onEnded { value in
                guard drag.isHeld else { return }
                drag.release()
                let dx = value.translation.width
                let predicted = value.predictedEndTranslation.width
                if dx > 90 || predicted > 180 {
                    onClose()
                } else {
                    withAnimation(.snappy(duration: 0.25)) {
                        drag.putBack()
                    }
                }
            }
    }

    /// Leading page margin + leading pane + fold band = trailing edge of the
    /// fold (`x 495` on the 951 pt Duo).
    private var leftClearance: CGFloat {
        guard let leadingPane else { return 0 }
        return Spacing.page + leadingPane + Spacing.foldGap
    }

    private func panel(_ item: Item) -> some View {
        VStack(spacing: 0) {
            OverlayHeader(title: title(item), subtitle: subtitle(item), sideSheet: sideSheet(item), onClose: onClose)
            content(item)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background {
            PanelMaterialFill()
                .ignoresSafeArea(.container, edges: [.top, .bottom, .trailing])
        }
        .overlay(alignment: .leading) {
            Rectangle()
                .fill(.white.opacity(0.14))
                .frame(width: 0.5)
                .ignoresSafeArea(.container, edges: [.top, .bottom])
        }
    }
}
