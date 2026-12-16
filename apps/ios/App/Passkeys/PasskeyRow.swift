import Core
import SwiftUI

/// One passkey on Settings' Passkeys page (a Settings card): its name, when
/// it was added and last used, and its Rename and Remove behind ⋯, the same
/// two on a long press and as VoiceOver actions.
struct PasskeyRow: View {
    let passkey: Passkey
    let now: Date
    /// The words before its days (the answer's, or the app's own).
    let dates: PasskeyWords.Dates
    let onRename: () -> Void
    let onRemove: () -> Void

    var body: some View {
        HStack(spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: passkey.name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(verbatim: passkey.line(now: now, words: dates))
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)

            Menu {
                actions
            } label: {
                Image(systemName: "ellipsis")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(width: 44, height: 44)
                    .contentShape(.rect)
            }
            .accessibilityLabel(Text(.moreActions(passkey.name)))
        }
        .padding(.leading, Spacing.cardPad)
        .padding(.trailing, Spacing.s4)
        .padding(.vertical, Spacing.s8)
        .frame(minHeight: 64)
        .settingsCard()
        .contentShape(.contextMenuPreview, .rect(cornerRadius: 16))
        .contextMenu { actions }
        .accessibilityElement(children: .contain)
        .accessibilityActions { actions }
    }

    @ViewBuilder
    private var actions: some View {
        Button(action: onRename) {
            Label { Text(.renamePasskey) } icon: { Image(systemName: "pencil") }
        }
        Button(role: .destructive, action: onRemove) {
            Label { Text(.removePasskey) } icon: { Image(systemName: "trash") }
        }
    }
}
