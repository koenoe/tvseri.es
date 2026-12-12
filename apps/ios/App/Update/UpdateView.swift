import Core
import SwiftUI

// Provisional: no Update board on the Duo canvas yet; plain kit tokens only.
/// The server no longer accepts this build (426): one screen, one way on.
/// It stands above the welcome screen and the app alike, since no request
/// this build makes will be answered.
struct UpdateView: View {
    @Environment(\.openURL) private var openURL

    var body: some View {
        FullScreenMessage {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Text(.updateTitle)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(.updateBody)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
            }
        } action: {
            Button(.update) { openURL(StorePage.url) }
                .buttonStyle(.primaryCapsule)
        }
    }
}

#Preview {
    UpdateView()
}
