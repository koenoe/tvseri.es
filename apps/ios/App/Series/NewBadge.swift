import Core
import SwiftUI

/// "New" beside a watch-date choice that arrived lately.
struct NewBadge: View {
    var body: some View {
        Text("New")
            .kitFont(.overline)
            .foregroundStyle(.white.opacity(0.8))
            .padding(.horizontal, Spacing.s6)
            .frame(height: 18)
            .background(.white.opacity(0.12), in: .capsule)
    }
}
