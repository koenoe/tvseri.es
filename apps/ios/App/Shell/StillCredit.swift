import SwiftUI

/// The still's optional quote and episode credit (`tvseries-ios-signed-out-signin-explorations.html`).
struct StillCredit: View {
    let quote: String?
    let credit: String
    var alignment: HorizontalAlignment = .leading

    var body: some View {
        VStack(alignment: alignment, spacing: 0) {
            if let quote, !quote.isEmpty {
                // The web's `StillCredit`: `text-body-sm text-white/80`,
                // the credit `text-caption text-white/60`.
                Text(quote)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
            }
            Text(credit)
                .kitFont(.caption, size: 12.5)
                .foregroundStyle(.white.opacity(0.6))
        }
        .multilineTextAlignment(alignment == .trailing ? .trailing : .leading)
        .accessibilityElement(children: .combine)
    }
}
