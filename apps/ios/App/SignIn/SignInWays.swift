import Core
import SwiftUI

/// Where sign-in starts with no scene (a mark, the Watchlist, Settings' Sign
/// in): every way in, listed at once (owner, 15 Dec): Apple's button first,
/// then each other way as a row in the config's order. No line and no list
/// inside the prompt: a second menu nested in a sheet or card hid the ways
/// behind a tap and, open wide, popped over Apple, clipped.
struct SignInWays: View {
    /// After a way's own sheet has ended: the prompt goes.
    let onDone: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        let config = model.config.signIn
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if config.offersApple {
                ApplePill(fullWidth: true)
                    .recordsSnapshotFrame("sign-in-apple")
            }
            OtherWaysList(ways: config.otherWays, onDone: onDone)
        }
    }
}
