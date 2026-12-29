import Core
import SwiftUI

/// Held tall (and wherever the system sheet shows): a sheet in a
/// `NavigationStack`, the title inline and centred, Close, at one detent
/// fitted to its content and the bar over it, measured as the Remote's.
/// No `.medium` before the measure and no `.large` beside it: the sheet
/// opened at `.medium` and kept a detent far taller than its few rows
/// (15 Dec). Past the screen's height (the largest text sizes) the system
/// holds the detent at its tallest and the rows scroll.
struct SignInSheet: View {
    let overlay: SignInOverlay
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        SignInOverlayBody(overlay: overlay, onClose: onClose)
            .padding(.horizontal, Spacing.s24)
            .padding(.top, Spacing.s12)
            .padding(.bottom, Spacing.s24)
            .fittedSheet(Text(verbatim: SignInOverlayBody.title(of: overlay, in: model.config.signIn)), onClose: onClose)
    }
}
