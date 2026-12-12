import SwiftUI

/// The filled capsule inside content (the web's Seen-before answers,
/// `PromptCard`): white/14, no hairline, 34 tall. On phones (`wide: false`),
/// `meta` 500 centred in its equal column, 4 in; open wide (`wide: true`),
/// `bodySm` 500 hugging its label, 14 in (`md:px-3.5 md:text-body-sm`). Pressed
/// white/24 (the web's hover) at 0.96; disabled 30%. A 44 pt target around the
/// 34 pt look (the web's `after:-inset-y-[5px]`), without taking the room.
struct FilledCapsule: ButtonStyle {
    var wide = false

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .footnote) private var height: CGFloat = 34

    func makeBody(configuration: Configuration) -> some View {
        let reach = max(0, (44 - height) / 2)
        configuration.label
            .kitFont(wide ? .bodySm : .meta, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(.white)
            .padding(.horizontal, wide ? 14 : Spacing.s4)
            .frame(maxWidth: wide ? nil : .infinity, minHeight: height)
            .background(.white.opacity(configuration.isPressed ? 0.24 : 0.14), in: .capsule)
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
            .opacity(isEnabled ? 1 : 0.3)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == FilledCapsule {
    static var filledCapsule: FilledCapsule { FilledCapsule() }

    static func filledCapsule(wide: Bool) -> FilledCapsule {
        FilledCapsule(wide: wide)
    }
}
