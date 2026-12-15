import Core
import SwiftUI

/// Passkeys with none yet (the web's `PASSKEYS_EMPTY`), as a Settings card
/// above the Add card.
struct PasskeysEmptyCard: View {
    let words: PasskeyWords.Empty

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(verbatim: words.title)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
            Text(verbatim: words.body)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.cardPad)
        .settingsCard()
        .accessibilityElement(children: .combine)
    }
}
