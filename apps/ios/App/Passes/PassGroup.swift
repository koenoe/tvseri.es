import SwiftUI

extension View {
    /// A pass page's group: white/5, radius 16, 16 at the sides
    func passGroup() -> some View {
        padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 16))
    }
}
