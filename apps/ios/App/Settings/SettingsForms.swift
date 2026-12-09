import Core
import SwiftUI

/// Settings in each of the shell's overlay forms (`DuoOverlayHost`): held
/// tall the sheet, closed the card's body on its glass, open wide the
/// full-width card over the page. All three draw one `SettingsModal` on the
/// same navigation state.
struct SettingsForms {
    let navigation: Binding<SettingsNavigation>
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let onClose: () -> Void

    func sheet() -> some View {
        SettingsModal(navigation: navigation, split: false, onClose: onClose)
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
    }

    func cardBody() -> some View {
        SettingsModal(navigation: navigation, split: false, onClose: onClose)
    }

    func cardFill() -> some View {
        CardLiquidGlassFill()
    }

    /// Mounted throughout open wide, so its removal animates.
    func panel(isOpen: Bool) -> some View {
        WideModalOverlay(
            item: isOpen ? true : nil,
            leadingBarInset: leadingBarInset,
            trailingBarInset: trailingBarInset,
            onClose: onClose
        ) { _ in
            SettingsModal(navigation: navigation, split: true, onClose: onClose)
        } background: { _ in
            PanelMaterialFill()
        }
    }
}
