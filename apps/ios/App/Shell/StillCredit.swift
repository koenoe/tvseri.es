import AuthenticationServices
import Core
import SwiftUI

/// "Where everybody knows your name." and whose line it is.
struct StillCredit: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(.stillCheersQuote)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
            Text(.stillCheersCredit)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
        .accessibilityElement(children: .combine)
    }
}
