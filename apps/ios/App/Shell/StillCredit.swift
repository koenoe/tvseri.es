import SwiftUI

/// The still's optional quote and episode credit (`tvseries-ios-signed-out-signin-explorations.html`).
struct StillCredit: View {
    let quote: String?
    let credit: String
    var alignment: HorizontalAlignment = .leading

    @ScaledMetric(relativeTo: .subheadline) private var quoteSize: CGFloat = 13.5
    @ScaledMetric(relativeTo: .caption) private var creditSize: CGFloat = 12.5

    var body: some View {
        VStack(alignment: alignment, spacing: 3) {
            if let quote, !quote.isEmpty {
                Text(quote)
                    .font(.custom(KitFont.Face.inter.name, size: quoteSize, relativeTo: .subheadline))
                    .foregroundStyle(.white.opacity(0.8))
            }
            Text(credit)
                .font(.custom(KitFont.Face.inter.name, size: creditSize, relativeTo: .caption))
                .foregroundStyle(.white.opacity(0.6))
        }
        .multilineTextAlignment(alignment == .trailing ? .trailing : .leading)
        .accessibilityElement(children: .combine)
    }
}
