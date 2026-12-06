import SwiftUI

/// A toy's card (the boards' `k-card`: black/22, r16): 24 in open wide (the
/// board's `--k-card-pad-lg`), 16 closed and held tall (the web's phone
/// cards' `p-4`), on the page margin.
struct ToyPanel<Content: View>: View {
    @ViewBuilder let content: Content

    @Environment(\.pose) private var pose

    var body: some View {
        content
            .padding(pose == .wide ? Spacing.cardPadLarge : Spacing.cardPad)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.black.opacity(0.22), in: .rect(cornerRadius: 16))
            .clipShape(.rect(cornerRadius: 16))
            .padding(.horizontal, Spacing.page)
    }
}
