import SwiftUI

extension View {
    /// The chip an episode's code stands in on a picture of it, cyan as
    /// what's next everywhere. The caller sets the code's size and height.
    func episodeCodeChip() -> some View {
        foregroundStyle(Color.cyan)
            .padding(.horizontal, 6)
            .background(Color(.groundDeep).opacity(0.82), in: .rect(cornerRadius: 6))
            .overlay {
                RoundedRectangle(cornerRadius: 6)
                    .strokeBorder(Color.cyan.opacity(0.35), lineWidth: 1)
            }
    }
}
