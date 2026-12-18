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
    /// Its content may cover the whole window (Settings' opened pass) and
    /// cuts itself at the card's edges (`cardBleed`)
    var bleeds = false
    let onClose: () -> Void
    @ViewBuilder let content: (Item) -> Content
    @ViewBuilder let background: (Item) -> Background

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.drawsSideBar) private var drawsSideBar

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius)
        // With no bar beside it the card spans the window, less its margins.
        let leading = max(Spacing.s8, leadingBarInset + Spacing.s8)
        let trailing = max(Spacing.s8, trailingBarInset + Spacing.s8)
        let bypassesBars = fittedWidth != nil || leadingBarInset > 0 || trailingBarInset > 0 || !drawsSideBar

        ZStack {
            if item != nil {
                WideModalScrim(onClose: onClose)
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
                        .environment(\.cardBleed, bleeds ? EdgeInsets(top: Spacing.s8, leading: leading, bottom: Spacing.s8, trailing: trailing) : nil)
                        .modifier(OverlayCardGround(shape: shape, line: .white.opacity(0.18), bleeds: bleeds) { background(item) })
                        // The card's own frame, for the window tests.
                        .recordsSnapshotFrame("overlay-surface")
                        .padding(.vertical, Spacing.s8)
                        .padding(.leading, leading)
                        .padding(.trailing, trailing)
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

/// An opened pass's ground beside the card isn't dimmed (`ClosedCardScrim`)
private struct WideModalScrim: View {
    let onClose: () -> Void

    @Environment(PassBackdrop.self) private var backdrop: PassBackdrop?

    var body: some View {
        DismissScrim(opacity: 0.36 * (1 - (backdrop?.openness ?? 0)), onClose: onClose)
    }
}

/// The card's ground, hairline and shadow. One that bleeds keeps them under
/// its content, which cuts itself; any other is cut here.
private struct OverlayCardGround<Ground: View>: ViewModifier {
    let shape: RoundedRectangle
    let line: Color
    let bleeds: Bool
    @ViewBuilder let ground: () -> Ground

    func body(content: Content) -> some View {
        if bleeds {
            content.background { edged(ground()) }
        } else {
            edged(content.background { ground() })
        }
    }

    private func edged(_ card: some View) -> some View {
        card
            .overlay { shape.strokeBorder(line, lineWidth: 0.5).allowsHitTesting(false) }
            .clipShape(shape)
            .modifier(PassCardShadow(opacity: 0.42, radius: 28, y: 12))
    }
}
