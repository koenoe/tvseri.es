import SwiftUI

/// Open wide, the bar-clearing full-width modal card over the page (an
/// episode, watch history). Kept continuously mounted and
/// driven by `item` so scrim and scale/opacity transitions animate in and out
/// cleanly without UIKit `.sheet` width limits.
struct WideModalOverlay<Item: Equatable, Content: View, Background: View>: View {
    let item: Item?
    /// A short task's card (the no-scene Sign in): this wide, as tall as
    /// its content, centred on the window, instead of the full-width card.
    var fittedWidth: CGFloat?
    var cornerRadius: CGFloat = 34
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let onClose: () -> Void
    @ViewBuilder let content: (Item) -> Content
    @ViewBuilder let background: (Item) -> Background

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.drawsSideBar) private var drawsSideBar

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius)
        // With no bar beside it the card spans the window, less its margins.
        let bypassesBars = fittedWidth != nil || leadingBarInset > 0 || trailingBarInset > 0 || !drawsSideBar

        ZStack {
            if item != nil {
                DismissScrim(opacity: 0.36, onClose: onClose)
                    .transition(.opacity)
                    .zIndex(0)
            }

            // The card's room is laid out before the card comes: past the
            // bars' safe area on an always-mounted layer, not on the card.
            // On the card, inside its scale entrance, the safe area was
            // ignored only after the card was first laid out, so Settings
            // came in a bar's width narrow and then widened (owner, 11 Dec,
            // open wide; `SettingsEntranceWidthTests`).
            ZStack {
                if let item {
                    content(item)
                        .frame(width: fittedWidth)
                        .background { background(item) }
                        .overlay {
                            shape.strokeBorder(.white.opacity(0.18), lineWidth: 0.5)
                                .allowsHitTesting(false)
                        }
                        .clipShape(shape)
                        // The card's own frame, for the window tests.
                        .recordsSnapshotFrame("overlay-surface")
                        .shadow(color: .black.opacity(0.42), radius: 28, y: 12)
                        .padding(.vertical, Spacing.s8)
                        .padding(.leading, max(Spacing.s8, leadingBarInset + Spacing.s8))
                        .padding(.trailing, max(Spacing.s8, trailingBarInset + Spacing.s8))
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { onClose() }
                        .transition(
                            reduceMotion
                                ? .opacity
                                : .scale(scale: 0.96).combined(with: .opacity)
                        )
                }
            }
            // A fitted card centres on the window, as an alert does: its
            // room spans the window, past the bars' insets (centred in what
            // they left, it sat 75 pt left of centre open wide).
            .frame(maxWidth: fittedWidth == nil ? nil : .infinity)
            .modifier(HorizontalSafeAreaBypass(enabled: bypassesBars))
            .zIndex(1)
        }
        .ignoresSafeArea(.container, edges: .bottom)
        .allowsHitTesting(item != nil)
    }
}
