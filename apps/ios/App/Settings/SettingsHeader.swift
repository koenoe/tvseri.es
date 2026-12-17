import Core
import SwiftUI

/// Settings' header in every pose: the title centred, the leading 44 pt
/// glass circle closing Settings at its list (back to wherever it was
/// opened) or going back from a pushed page, and a hairline under it. A
/// form's Save is the trailing circle, and while it has changes its Cancel
/// takes the leading one (`SettingsFormActions`, ACTION-AUDIT ST4).
struct SettingsHeader: View {
    struct Sidebar {
        let shown: Bool
        let toggle: () -> Void
    }

    /// None where the page's own top names it (a pass's page)
    let title: String?
    let leading: SettingsNavigation.Leading
    /// Open wide, the list's button beside the leading circle
    var sidebar: Sidebar?
    let onClose: () -> Void
    let onBack: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.settingsFormActions) private var formActions
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                if let title {
                    Text(title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .padding(.horizontal, 68)
                        .accessibilityAddTraits(.isHeader)
                }

                HStack(spacing: Spacing.s8) {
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
                    if let sidebar {
                        // The Library's button, as a header circle here:
                        // Settings' header is its own, not a toolbar
                        SidebarToggleButton(shown: sidebar.shown, toggle: sidebar.toggle)
                            .labelStyle(.iconOnly)
                            .buttonStyle(.glassCircle(SheetClose.diameter))
                    }
                    Spacer(minLength: 0)
                    confirm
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

    /// Save while the form has changes; once a save lands, its label swaps
    /// to "Saved" for a second, then it leaves (`SettingsFormActions`).
    @ViewBuilder
    private var confirm: some View {
        switch formActions?.confirm {
        case let .save(enabled):
            Button {
                formActions?.runSave(reduceMotion: reduceMotion)
            } label: {
                Image(systemName: "checkmark")
                    .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                    .foregroundStyle(.primary)
            }
            .buttonStyle(.glassCircle(SheetClose.diameter))
            .disabled(!enabled)
            .accessibilityLabel(Text(.saveChanges))
            .transition(Swap.transition(reduceMotion: reduceMotion))
            .recordsSnapshotFrame("settings-save")
        case .saved:
            Label {
                Text(.saved)
            } icon: {
                Image(systemName: "checkmark")
            }
            .kitFont(.bodySm, weight: .semibold)
            .foregroundStyle(.white)
            .padding(.horizontal, Spacing.s16)
            .frame(height: SheetClose.diameter)
            .glassEffect(.regular, in: .capsule)
            .accessibilityElement(children: .combine)
            .transition(Swap.transition(reduceMotion: reduceMotion))
            .recordsSnapshotFrame("settings-saved")
        case nil:
            EmptyView()
        }
    }
}
