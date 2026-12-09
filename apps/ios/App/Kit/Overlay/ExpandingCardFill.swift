import SwiftUI

/// A closed card's fill that turns solid as it grows: Liquid Glass at
/// medium height, `ground` once dragged to full height.
struct ExpandingCardFill: View {
    let expanded: Bool
    let ground: Color

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            CardLiquidGlassFill()
            ground.opacity(expanded ? 1 : 0)
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: expanded)
    }
}
