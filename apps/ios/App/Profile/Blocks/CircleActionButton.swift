import SwiftUI

/// Web `CircleButton` (`ToggleEye`, `WatchlistAdd` as the bookmark, KT8): uses our shared
/// `.glassCircle(size, roomy:)` Liquid Glass button when resting, and a solid
/// white active circle (`.ink` glyph) inside a `44 pt` hit target when latched.
struct CircleActionButton: View {
    let glyph: Glyph
    var activeGlyph: Glyph? = nil
    var isActive = false
    var size: CGFloat = 32
    var isDisabled = false
    let accessibilityLabel: String
    let action: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let iconSize: CGFloat = size >= 44 ? 18 : 16
        let displayGlyph = (isActive ? activeGlyph : nil) ?? glyph

        Group {
            if isActive {
                Button(action: action) {
                    GlyphIcon(glyph: displayGlyph, size: iconSize)
                        .foregroundStyle(Color.ink)
                }
                .buttonStyle(ActiveCircleStyle(diameter: size, roomy: size >= 44))
            } else {
                Button(action: action) {
                    GlyphIcon(glyph: displayGlyph, size: iconSize)
                        .foregroundStyle(.white)
                }
                .buttonStyle(.glassCircle(size, roomy: size >= 44))
            }
        }
        .disabled(isDisabled)
        .sensoryFeedback(.selection, trigger: isActive)
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: isActive)
        .accessibilityLabel(accessibilityLabel)
    }
}

private struct ActiveCircleStyle: ButtonStyle {
    let diameter: CGFloat
    let roomy: Bool

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let reach = max(0, (44 - diameter) / 2)
        configuration.label
            .frame(width: diameter, height: diameter)
            .background(.white.opacity(configuration.isPressed ? 0.88 : 1), in: .circle)
            .opacity(isEnabled ? 1 : 0.35)
            .padding(reach)
            .contentShape(.rect)
            .padding(roomy ? 0 : -reach)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
