import SwiftUI

/// Your data's delete card: a red-tinted card, what goes, and the button
/// that asks first. Side by side; stacked at accessibility sizes.
struct DeleteAccountCard: View {
    let isDeleting: Bool
    let onDelete: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s12))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s12))

        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(.deleteAccount)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            layout {
                VStack(alignment: .leading, spacing: 0) {
                    // `DataCard`'s row title: `text-body-sm font-semibold`.
                    Text(.deleteEverything)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    Text(.deleteAccountFooter)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Button(action: onDelete) {
                    HStack(spacing: Spacing.s8) {
                        if isDeleting {
                            ProgressView()
                                .controlSize(.small)
                                .accessibilityLabel(Text(.deletingAccount))
                        } else {
                            GlyphIcon(glyph: .trash16, textStyle: .subheadline)
                        }
                        Text(.deleteAccount)
                    }
                }
                .buttonStyle(.dangerCapsule)
                .disabled(isDeleting)
                // Beside the text the label never truncates: the text wraps
                // instead. Stacked, the card's width bounds it.
                .fixedSize(horizontal: !typeSize.isAccessibilitySize, vertical: false)
            }
            .padding(.vertical, Spacing.s12)
        }
        .padding(Spacing.cardPad)
        .background(DangerCapsule.tint.opacity(0.06), in: .rect(cornerRadius: 16))
        .overlay {
            RoundedRectangle(cornerRadius: 16)
                .strokeBorder(DangerCapsule.tint.opacity(0.18), lineWidth: 1)
        }
    }
}
