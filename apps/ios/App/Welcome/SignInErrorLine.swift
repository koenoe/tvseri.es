import Core
import SwiftUI

/// Why the last sign-in didn't end signed in, above the button that tries
/// again.
struct SignInErrorLine: View {
    let error: SignInError

    var body: some View {
        Label {
            Text(message)
        } icon: {
            Image(systemName: "exclamationmark.circle")
        }
        .kitFont(.meta)
        .foregroundStyle(.white.opacity(0.8))
    }

    var message: LocalizedStringResource {
        switch error {
        case .refused: .signInRefused
        case .unavailable: .signInUnavailable
        }
    }
}
