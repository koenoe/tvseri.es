import SwiftUI

/// Web `LANE_ROW_BUTTON` (`28 pt` visual capsule with a full `44 pt` vertical
/// tap area): used inside `SeasonLedger` ("Watched" / "Skipped") and `Paused`
/// ("Snooze" / "Stop watching").
struct ProfileLaneButtonStyle: ButtonStyle {
    enum Tone {
        case primary
        case secondary
    }

    var tone: Tone = .primary

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .kitFont(.bodySm, weight: .medium)
            .foregroundStyle(.white.opacity(tone == .primary ? 1 : 0.8))
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, Spacing.s8)
            .frame(height: 28)
            .overlay {
                Capsule()
                    .strokeBorder(.white.opacity(0.25), lineWidth: 2)
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
            .padding(.vertical, -Spacing.s8)
            .opacity(configuration.isPressed ? 0.65 : 1)
    }
}
