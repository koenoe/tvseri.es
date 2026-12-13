import SwiftUI

/// A destructive capsule inside content (the web's `DANGER_BUTTON`): the
/// `sm` capsule's metrics on a red tint, its label in `danger`. Delete
/// account's button, and a service's Disconnect.
struct DangerCapsule: ButtonStyle {
    /// The board's delete red (#e5484d): only its tints show, and the label
    /// takes `danger`, which keeps 7.4:1.
    static let tint = Color(red: 229 / 255, green: 72 / 255, blue: 77 / 255)

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .kitFont(.bodySm, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(Color(.danger))
            .padding(.leading, CapsuleSize.sm.iconPadding)
            .padding(.trailing, CapsuleSize.sm.padding)
            .frame(minHeight: CapsuleSize.sm.height)
            .background(DangerCapsule.tint.opacity(configuration.isPressed ? 0.2 : 0.12), in: .capsule)
            .overlay {
                Capsule().strokeBorder(DangerCapsule.tint.opacity(0.35), lineWidth: 1)
            }
            .contentShape(.capsule)
            .opacity(isEnabled ? 1 : 0.4)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == DangerCapsule {
    static var dangerCapsule: DangerCapsule { DangerCapsule() }
}
