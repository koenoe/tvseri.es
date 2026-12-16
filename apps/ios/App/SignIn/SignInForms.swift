import Core
import SwiftUI

/// The shell's sign-in overlays in each form (`DuoOverlayHost`), each
/// fitted to its content: held tall the sheet (`SignInSheet`); closed the
/// fitted card on Liquid Glass with its header, as the season panel's; open
/// wide the no-scene prompt is a card centred over the page (`panel`;
/// the scene line's other ways open wide come from its own popover, so they
/// have no panel).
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
                cardContent(overlay)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    func cardFill() -> some View {
        CardLiquidGlassFill()
    }

    func panel(isOpen: Bool) -> some View {
        WideModalOverlay(item: isOpen ? SignInOverlay.signIn : nil, fittedWidth: Self.wideWidth, onClose: onClose) { overlay in
            VStack(spacing: 0) {
                OverlayHeader(title: SignInOverlayBody.title(of: overlay, in: config), focusesTitle: true, onClose: onClose)
                // As tall as its ways; past the window's height (the
                // largest text sizes) the same ways scroll.
                ViewThatFits(in: .vertical) {
                    cardContent(overlay)
                    ScrollView {
                        cardContent(overlay)
                    }
                    .scrollIndicators(.hidden)
                }
            }
        } background: { _ in
            PanelMaterialFill()
        }
    }

    /// The card's width open wide: Apple's button and the rows' two lines
    /// at a comfortable measure, well clear of a half-screen pane.
    static let wideWidth: CGFloat = 400

    /// The ways inside a card, closed and open wide alike: 20 in at the
    /// sides, so a pressed row's rounded-14 fill is concentric with the
    /// card's 34 corners (14 + 20).
    private func cardContent(_ overlay: SignInOverlay) -> some View {
        SignInOverlayBody(overlay: overlay, onClose: onClose)
            .padding(.horizontal, Spacing.s20)
            .padding(.top, Spacing.s12)
            .padding(.bottom, Spacing.s24)
    }
}
