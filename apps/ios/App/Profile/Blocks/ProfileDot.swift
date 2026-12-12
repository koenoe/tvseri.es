import SwiftUI

/// Web `Dot` (`blocks/Dot.tsx`): `8 × 8 pt` status circle, either solid
/// (`color`), hollow (`2 pt` ring in `color` for empty lanes), or glowing
/// (`0 0 10 px` bloom for non-empty `OutNow`).
struct ProfileDot: View {
    let color: Color
    var hollow = false
    var glow = false

    var body: some View {
        Group {
            if hollow {
                Circle()
                    .strokeBorder(color, lineWidth: 2)
            } else {
                Circle()
                    .fill(color)
                    .shadow(color: glow ? color : .clear, radius: glow ? 5 : 0)
            }
        }
        .frame(width: 8, height: 8)
        .accessibilityHidden(true)
    }
}
