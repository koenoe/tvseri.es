import SwiftUI

/// Open wide, the bar-clearing full-width modal card over the page (an
/// episode, watch history). Kept continuously mounted and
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
