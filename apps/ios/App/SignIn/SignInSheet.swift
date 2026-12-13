import Core
import SwiftUI

/// Held tall (and wherever the system sheet shows): a sheet in a
/// `NavigationStack`, the title inline and centred, Close, fitted to its
/// content up to `.large`, as the season sheet (`SeasonSheet`).
struct SignInSheet: View {
    let overlay: SignInOverlay
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @State private var measuredHeight: CGFloat = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                SignInOverlayBody(overlay: overlay, onClose: onClose)
                    .padding(.horizontal, Spacing.s24)
                    .padding(.top, Spacing.s12)
                    .padding(.bottom, Spacing.s24)
                    .measuresSheetContent($measuredHeight)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .navigationTitle(Text(verbatim: SignInOverlayBody.title(of: overlay, in: model.config.signIn)))
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents(detents)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }

    private var detents: Set<PresentationDetent> {
        measuredHeight > 0 ? [FittedSheet.detent(content: measuredHeight), .large] : [.medium, .large]
    }
}
