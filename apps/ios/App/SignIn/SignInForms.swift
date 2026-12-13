import Core
import SwiftUI

/// The shell's sign-in overlays in each form (`DuoOverlayHost`): held tall
/// the sheet (`SignInSheet`); closed the fitted card on Liquid Glass with
/// its header, as the season panel's; open wide the no-scene card is the
/// inspector right of the fold (the other ways open wide come from the
/// line's own popover, so they have no panel).
@MainActor
struct SignInForms {
    let config: SignInConfig
    let onClose: () -> Void

    func sheet(_ overlay: SignInOverlay) -> some View {
        SignInSheet(overlay: overlay, onClose: onClose)
    }

    func cardHeader(_ overlay: SignInOverlay) -> some View {
        OverlayHeader(title: SignInOverlayBody.title(of: overlay, in: config), focusesTitle: true, onClose: onClose)
    }

    func cardBody(_ overlay: SignInOverlay, maxContentHeight: CGFloat) -> some View {
        CappedScroll(maxHeight: maxContentHeight) {
            ClosedCardDragSurface {
                SignInOverlayBody(overlay: overlay, onClose: onClose)
                    .padding(.horizontal, Spacing.s20)
                    .padding(.top, Spacing.s12)
                    .padding(.bottom, Spacing.s24)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    func cardFill() -> some View {
        CardLiquidGlassFill()
    }

    func panel(isOpen: Bool) -> some View {
        InspectorOverlay(
            item: isOpen ? SignInOverlay.signIn : nil,
            title: { SignInOverlayBody.title(of: $0, in: config) },
            onClose: onClose
        ) { overlay in
            SignInOverlayBody(overlay: overlay, onClose: onClose)
                .padding(.horizontal, Spacing.s24)
                .padding(.top, Spacing.s16)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }
}
