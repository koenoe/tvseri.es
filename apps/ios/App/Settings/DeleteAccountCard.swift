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
                .buttonStyle(DangerCapsule())
                .disabled(isDeleting)
                // Beside the text the label never truncates: the text wraps
                // instead. Stacked, the card's width bounds it.
                .fixedSize(horizontal: !typeSize.isAccessibilitySize, vertical: false)
            }
            .padding(.vertical, Spacing.s12)
        }
        .padding(Spacing.cardPad)
        .background(Self.red.opacity(0.06), in: .rect(cornerRadius: 16))
        .overlay {
            RoundedRectangle(cornerRadius: 16)
                .strokeBorder(Self.red.opacity(0.18), lineWidth: 1)
        }
    }

    /// The board's delete red (#e5484d): only its tints show, and the label
    /// takes `danger`, which keeps 7.4:1.
    static let red = Color(red: 229 / 255, green: 72 / 255, blue: 77 / 255)
}

/// The delete card's capsule: the `sm` capsule's metrics on a red tint.
private struct DangerCapsule: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .kitFont(.bodySm, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(Color(.danger))
            .padding(.leading, CapsuleSize.sm.iconPadding)
            .padding(.trailing, CapsuleSize.sm.padding)
            .frame(minHeight: CapsuleSize.sm.height)
            .background(DeleteAccountCard.red.opacity(configuration.isPressed ? 0.2 : 0.12), in: .capsule)
            .overlay {
                Capsule().strokeBorder(DeleteAccountCard.red.opacity(0.35), lineWidth: 1)
            }
            .contentShape(.capsule)
            .opacity(isEnabled ? 1 : 0.4)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
