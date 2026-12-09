import SwiftUI

/// Web `CircleButton` (`controls.css`, `ToggleEye`, `WatchlistAdd`, PickOne):
/// `32 pt` (with `44 × 44` hit target) or `44 pt` outlined circle (`2 pt`
/// `.white.opacity(0.20)` off → `.white` + solid glyph when active).
struct CircleActionButton: View {
    let glyph: Glyph
    var activeGlyph: Glyph? = nil
    var isActive = false
    var size: CGFloat = 32
    var darkGlassFill = false
    var isDisabled = false
    let accessibilityLabel: String
    let action: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let iconSize: CGFloat = size >= 44 ? 18 : 16
        let displayGlyph = (isActive ? activeGlyph : nil) ?? glyph
        let hitSize = max(44, size)

        Button(action: action) {
            ZStack {
                if darkGlassFill {
                    Circle()
                        .fill(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.6))
                }
                Circle()
                    .strokeBorder(.white.opacity(isActive ? 1 : 0.2), lineWidth: 2)
                GlyphIcon(glyph: displayGlyph, size: iconSize)
                    .foregroundStyle(.white.opacity(isActive ? 1 : 0.8))
            }
            .frame(width: size, height: size)
            .frame(width: hitSize, height: hitSize)
            .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .disabled(isDisabled)
        .opacity(isDisabled ? 0.35 : 1)
        .frame(width: size, height: size)
        .sensoryFeedback(.selection, trigger: isActive)
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: isActive)
        .accessibilityLabel(accessibilityLabel)
    }
}
