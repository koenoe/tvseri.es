import Core
import SwiftUI

/// "Search didn't load for “…”" with Try again, the web's failed line.
struct SearchFailed: View {
    let query: String
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchFailed(query))
                .kitFont(.bodySm)
                .foregroundStyle(Color.rkW64)
            Button(action: retry) {
                Text(.tryAgain)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(Color.rkText)
                    .frame(minHeight: 44)
            }
            .buttonStyle(.plain)
        }
        .padding(.vertical, Spacing.s24)
    }
}
