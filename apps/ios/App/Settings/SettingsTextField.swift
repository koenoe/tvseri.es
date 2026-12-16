import SwiftUI

/// A Settings form field (the board's `st-in`): 48 tall on white/5 with a
/// white/12 rim, white/45 while typing and white/60 when its hint refuses
/// it (the welcome's style: danger red). A label above, a line under it.
struct SettingsTextField<Field: View>: View {
    let label: String
    /// The welcome's username step names the field in its head instead.
    var showLabel = true
    var invalid = false
    var focused = false
    var style: SettingsFieldStyle = .settings
    @ViewBuilder let field: Field

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if showLabel {
                Text(label)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .accessibilityHidden(true)
            }
            HStack(spacing: Spacing.s8) {
                field
            }
            .kitFont(.body, lineHeight: 24)
            .padding(.horizontal, 14)
            .frame(minHeight: 48)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
            .overlay {
                RoundedRectangle(cornerRadius: 12)
                    .strokeBorder(rim, lineWidth: 1)
            }
        }
    }

    private var rim: Color {
        if invalid {
            return style == .welcome ? Color(.danger).opacity(0.6) : .white.opacity(0.6)
        }
        return .white.opacity(focused ? 0.45 : 0.12)
    }
}
