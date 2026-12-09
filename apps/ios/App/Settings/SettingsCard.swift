import SwiftUI

extension View {
    /// Settings' card surface (the board's `st-card`): white/3.5 on a 1 pt
    /// white/6 rim, 16 round. The caller pads it.
    func settingsCard() -> some View {
        background(.white.opacity(0.035), in: .rect(cornerRadius: 16))
            .overlay {
                RoundedRectangle(cornerRadius: 16)
                    .strokeBorder(.white.opacity(0.06), lineWidth: 1)
            }
    }
}
