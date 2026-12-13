import SwiftUI

/// A quick choice of an inline panel (the Date panel's When, a first sync's
/// How far back): a 56 pt rounded-12 card on white/5, its title in body-sm
/// medium over its day in meta; on, white/14 with a white/50 ring.
struct DateQuickCard: View {
    let title: String
    let detail: String
    var isOn = false
    let action: () -> Void

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        Button(action: action) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(verbatim: detail)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
            .padding(.horizontal, Spacing.s12)
            .padding(.vertical, Spacing.s8)
            .background(isOn ? .white.opacity(0.14) : .white.opacity(0.05), in: shape)
            .overlay {
                if isOn {
                    shape.strokeBorder(.white.opacity(0.5), lineWidth: 1)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

/// An inline panel's head (the Date panel): its title in title-3, its line
/// under it, and a 28 pt × in a 44 pt target that closes it.
struct InlinePanelHeader: View {
    let title: String
    var subtitle: String? = nil
    let onClose: () -> Void

    var body: some View {
        HStack(alignment: .top, spacing: Spacing.s8) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                if let subtitle, !subtitle.isEmpty {
                    Text(verbatim: subtitle)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 0)
            Button(action: onClose) {
                Image(systemName: "xmark")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.7))
                    .frame(width: 28, height: 28)
                    .background(.white.opacity(0.08), in: .circle)
                    .frame(width: 44, height: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(.close))
        }
    }
}
