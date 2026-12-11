import Core
import SwiftUI

/// Settings' header in every pose: the title centred, the leading 44 pt
/// glass circle closing Settings at its list (back to wherever it was
/// opened) or going back from a pushed page, and a hairline under it. A
/// form's Save is the trailing circle, and while it has changes its Cancel
/// takes the leading one (`SettingsFormActions`, ACTION-AUDIT ST4).
struct SettingsHeader: View {
    let title: String
    let leading: SettingsNavigation.Leading
    let onClose: () -> Void
    let onBack: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.settingsFormActions) private var formActions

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
                    if let cancel = formActions?.cancel {
                        CloseCircleButton(accessibilityLabel: .cancel, action: cancel)
                    } else {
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
                    }
                    Spacer(minLength: 0)
                    if let save = formActions?.save {
                        Button(action: save.action) {
                            Image(systemName: "checkmark")
                                .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                                .foregroundStyle(.primary)
                        }
                        .buttonStyle(.glassCircle(SheetClose.diameter))
                        .disabled(!save.enabled)
                        .accessibilityLabel(Text(.saveChanges))
                    }
                }
                .padding(.horizontal, Spacing.s16)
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
