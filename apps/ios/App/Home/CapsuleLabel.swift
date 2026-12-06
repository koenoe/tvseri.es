import SwiftUI

/// A bordered capsule's label on Home (Watchlist, Roll again): the words in
/// bodySm 500 and an SF Symbol at 16 pt, weight matched (Guide ·
/// Typography, Symbols: "16 in labels"), scaling with Dynamic Type; one
/// line, never truncated.
struct CapsuleLabel: View {
    let title: LocalizedStringResource
    let symbol: String

    var body: some View {
        Label {
            Text(title)
                .kitFont(.bodySm, weight: .medium)
        } icon: {
            Image(systemName: symbol)
                .font(.callout.weight(.medium))
        }
        .lineLimit(1)
    }
}
