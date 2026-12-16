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
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
    }

    func cardBody() -> some View {
        modal(split: false)
    }

    func cardFill() -> some View {
        Self.surface
    }

    /// Settings' card, closed and open wide: one opaque surface, the shade
    /// the glass read over the ground (ground + 8% white). Settings is the
    /// app's one full-size modal of dense content, and glass let the page's
    /// art bleed through behind its cards (owner, 16 Dec: open wide over
    /// Home, the glass far too light); the system's own sheet is glass only
    /// at partial height and opaque full size. Glass stays on the floating
    /// controls: × and the header's.
    static let surface = Color(.ground).mix(with: .white, by: 0.08, in: .device)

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
            Self.surface
        }
    }

    /// The one modal every form draws, with the shell's toasts inside it.
    private func modal(split: Bool) -> some View {
        SettingsModal(navigation: navigation, split: split, onClose: onClose)
            .environment(\.toastCenter, toast)
            .overlay { ToastOverlay(center: toast) }
    }
}
