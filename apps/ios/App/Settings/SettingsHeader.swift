import Core
import SwiftUI

/// Settings' header in every pose: the title centred, the leading 44 pt
/// glass circle closing Settings at its list (back to wherever it was
/// opened) or going back from a pushed page, and a hairline under it.
struct SettingsHeader: View {
    let title: String
    let leading: SettingsNavigation.Leading
    let onClose: () -> Void
    let onBack: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                Text(title)
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .padding(.horizontal, 68)
                    .accessibilityAddTraits(.isHeader)

                HStack {
                    switch leading {
                    case .close:
                        CloseCircleButton(action: onClose)
                    case .back:
                        Button(action: onBack) {
                            Image(systemName: "chevron.left")
                                .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                                .foregroundStyle(.primary)
                        }
                        .buttonStyle(.glassCircle(SheetClose.diameter))
                        .accessibilityLabel(Text(.back))
                    }
                    Spacer(minLength: 0)
                }
                .padding(.leading, Spacing.s16)
            }
            .frame(height: 60)
            .contentShape(.rect)
            .closedCardHeaderDrag(closedCardDrag)

            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)
        }
    }
}
