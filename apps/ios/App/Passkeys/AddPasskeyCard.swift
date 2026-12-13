import SwiftUI

/// Passkeys' Add card (a Settings card): what a passkey does, and Add a
/// passkey, which runs the platform's sheet. At the account's limit the
/// button stays, unpressable, and the line says why.
struct AddPasskeyCard: View {
    let canAdd: Bool
    let isAdding: Bool
    let onAdd: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s12))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s12))

        layout {
            VStack(alignment: .leading, spacing: 2) {
                Text(.addPasskey)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Text(canAdd ? .addPasskeyLine : .passkeyLimitLine)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)

            Button(action: onAdd) {
                HStack(spacing: Spacing.s8) {
                    if isAdding {
                        ProgressView()
                            .controlSize(.small)
                    } else {
                        GlyphIcon(glyph: .plus12, size: 16, textStyle: .subheadline)
                            .accessibilityHidden(true)
                    }
                    Text(.addPasskeyButton)
                }
            }
            .buttonStyle(BorderedCapsule(size: .sm))
            .disabled(!canAdd || isAdding)
            .accessibilityLabel(Text(.addPasskey))
            // Beside the text the label never truncates: the text wraps.
            .fixedSize(horizontal: !typeSize.isAccessibilitySize, vertical: false)
            .recordsSnapshotFrame("passkeys-add")
        }
        .padding(Spacing.cardPad)
        .settingsCard()
    }
}
