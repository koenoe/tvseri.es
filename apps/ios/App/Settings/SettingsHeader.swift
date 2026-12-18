import Core
import SwiftUI

/// Settings' header in every pose: the page's name centred once its own
/// heading has scrolled away (`SettingsBarName`), the leading 44 pt
/// glass circle closing Settings at its list (back to wherever it was
/// opened) or going back from a pushed page, and a hairline under it. A
/// form's Save is the trailing circle, and while it has changes its Cancel
/// takes the leading one (`SettingsFormActions`, ACTION-AUDIT ST4).
struct SettingsHeader: View {
    struct Sidebar {
        let shown: Bool
        let toggle: () -> Void
    }

    let title: String
    /// The page has that name as its heading
    var isOnPage = false
    let leading: SettingsNavigation.Leading
    /// Open wide, the list's button beside the leading circle
    var sidebar: Sidebar?
    let onClose: () -> Void
    let onBack: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.settingsFormActions) private var formActions
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.passFlight) private var flight

    var body: some View {
        // Over an opened pass it is that page's bar: back at the pass's
        // left edge, Sync now at its right, and nothing else until the pass
        // has scrolled away
        let overPass = flight?.hasBar ?? false
        let closes = leading == .close && !overPass
        VStack(spacing: 0) {
            ZStack {
                SettingsBarName(name: title, isOnPage: isOnPage)
                    .padding(.horizontal, 68)
                    .accessibilityHidden(overPass)
                    .modifier(PassGivesWay())

                HStack(spacing: Spacing.s8) {
                    if let cancel = formActions?.cancel {
                        CloseCircleButton(accessibilityLabel: .cancel, action: cancel)
                    } else {
                        // Open wide an opened pass turns Close into Back, one
                        // circle all the way
                        switch leading {
                        case .close where sidebar == nil:
                            CloseCircleButton(action: onClose)
                        case .back where sidebar != nil && !overPass:
                            Button(action: onBack) {
                                Image(systemName: "chevron.left")
                                    .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                                    .foregroundStyle(.primary)
                            }
                            .buttonStyle(.glassCircle(SheetClose.diameter))
                            .accessibilityLabel(Text(.back))
                        default:
                            Button(action: closes ? onClose : onBack) {
                                PassBackGlyph()
                            }
                            .buttonStyle(.glassCircle(SheetClose.diameter))
                            .accessibilityLabel(closes ? Text(.close) : Text(.back))
                        }
                    }
                    if let sidebar {
                        ZStack(alignment: .leading) {
                            // The Library's button, as a header circle here:
                            // Settings' header is its own, not a toolbar
                            SidebarToggleButton(shown: sidebar.shown, toggle: sidebar.toggle)
                                .labelStyle(.iconOnly)
                                .buttonStyle(.glassCircle(SheetClose.diameter))
                                .allowsHitTesting(!overPass)
                                .accessibilityHidden(overPass)
                                .modifier(PassGivesWay())
                            PassBackWords(action: onBack)
                                .allowsHitTesting(overPass)
                        }
                    }
                    Spacer(minLength: 0)
                    confirm
                }
                .padding(.horizontal, Spacing.s16)
                .modifier(PassBarMoves())

                // Kept, out of sight: its glass made as a pass opens
                // dropped a frame
                if overPass || flight?.bar.sync != nil {
                    PassBarEnd()
                        .allowsHitTesting(overPass && flight?.barIsItsOwn ?? false)
                        .accessibilityHidden(!overPass)
                }
            }
            .frame(height: 60)
            .contentShape(.rect)
            // An opened pass takes the pull (`PassStage`)
            .closedCardHeaderDrag(overPass ? nil : closedCardDrag)

            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)
                .modifier(PassGivesWay())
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
