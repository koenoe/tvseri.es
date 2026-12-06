import SwiftUI

// Provisional: part of the Welcome screen, which has no board yet.
/// After a deletion: what happened and what happens next, as the web's
/// notice. VoiceOver reads it first, since the screen changed under the
/// member.
struct AccountDeletedNotice: View {
    @AccessibilityFocusState private var focused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(.accountDeletedTitle)
                .kitFont(.title3)
                .foregroundStyle(.white)
            Text(.accountDeletedBody)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
        }
        .padding(Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 16))
        .accessibilityElement(children: .combine)
        .accessibilityFocused($focused)
        .onAppear { focused = true }
    }
}
