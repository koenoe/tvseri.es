import Core
import SwiftUI

/// Where sign-in starts with no scene (a mark, the Watchlist, Settings' Sign
/// in): Apple's button, then the line, in the no-scene card.
struct SignInPair: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            if model.config.signIn.offersApple {
                ApplePill(fullWidth: true)
                    .recordsSnapshotFrame("sign-in-apple")
            }
            OtherWaysLine()
                .padding(.top, Spacing.s12)
        }
    }
}
