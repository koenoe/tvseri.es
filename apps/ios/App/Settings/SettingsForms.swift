import Core
import SwiftUI

/// Settings in each of the shell's overlay forms (`DuoOverlayHost`): held
/// tall the sheet, closed the card's body on its glass, open wide the
/// full-width card over the page. All three draw one `SettingsModal` on the
/// same navigation state. Its toasts are the shell's, shown inside each
/// form, over it and where VoiceOver reaches them: the card, like the sheet
/// and the panel, is modal, and the shell's host leaves a modal overlay's
/// toast to the overlay (`DuoOverlayHost.coversToast`). Closed, the card
/// drew none (owner, 12 Dec: a saved profile gave no sign at all).
struct SettingsForms {
    let navigation: Binding<SettingsNavigation>
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let toast: ToastCenter
    let onClose: () -> Void

    func sheet() -> some View {
        modal(split: false)
            // The same dense glass as closed and open wide, not the
            // system sheet's own
            .presentationBackground { PanelMaterialFill(tint: .dense) }
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
    }

    func cardBody() -> some View {
        modal(split: false)
    }

    /// Settings' glass, closed and open wide, is the other cards' made
    /// dense (`GlassTint`): its rows of cards are read, not glanced at
    func cardFill() -> some View {
        CardLiquidGlassFill(tint: .dense)
    }

    /// Mounted throughout open wide, so its removal animates.
    func panel(isOpen: Bool) -> some View {
        WideModalOverlay(
            item: isOpen ? true : nil,
            leadingBarInset: leadingBarInset,
            trailingBarInset: trailingBarInset,
            onClose: onClose
        ) { _ in
            modal(split: true)
        } background: { _ in
            PanelMaterialFill(tint: .dense)
        }
    }

    /// The one modal every form draws, with the shell's toasts inside it.
    private func modal(split: Bool) -> some View {
        SettingsModal(navigation: navigation, split: split, onClose: onClose)
            .environment(\.toastCenter, toast)
            .overlay { ToastOverlay(center: toast) }
    }
}
