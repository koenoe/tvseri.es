import AuthenticationServices
import Core
import SwiftUI

/// The web's `.remote-key`: an ink-6% key on white, with a 1 pt ink-7% line
/// and a 2 pt ink-14% edge at its foot; ink 10% pressed.
struct RemoteKeyStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(configuration.isPressed ? Color.rkKeyPressed : Color.rkKey, in: .rect(cornerRadius: 8))
            .overlay(alignment: .bottom) {
                UnevenRoundedRectangle(bottomLeadingRadius: 8, bottomTrailingRadius: 8)
                    .fill(Color.rkEdge)
                    .frame(height: 2)
            }
            .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(Color.rkLine, lineWidth: 1))
            .contentShape(.rect(cornerRadius: 8))
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
