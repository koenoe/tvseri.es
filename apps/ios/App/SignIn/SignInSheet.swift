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
    /// The content plus the bar over it, as the sheet lays them out.
    @State private var measuredHeight: CGFloat = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                SignInOverlayBody(overlay: overlay, onClose: onClose)
                    .padding(.horizontal, Spacing.s24)
                    .padding(.top, Spacing.s12)
                    .padding(.bottom, Spacing.s24)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            // The content and the bar as the scroll view lays them out (as
            // `RemoteSheet` measures its keys); `FittedSheet.barEstimate` is
            // only the bar before it.
            .onScrollGeometryChange(for: CGFloat.self) { geometry in
                (geometry.contentSize.height + geometry.contentInsets.top).rounded(.up)
            } action: { _, next in
                if measuredHeight.movedPastAPoint(to: next) { measuredHeight = next }
            }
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

    /// Before the measure, the default text size's height (`estimate`).
    private var detents: Set<PresentationDetent> {
        if measuredHeight > 0 { return [.height(measuredHeight)] }
        return [FittedSheet.detent(content: Self.estimate(overlay, ways: model.config.signIn.otherWays.count), bar: FittedSheet.barEstimate)]
    }

    /// The content's height at the default text size: Apple's 44 pt button
    /// and 12 under it for the prompt, each way's row with its line (72) and
    /// the rows' 6 apart, inside the body's 12 above and 24 below.
    static func estimate(_ overlay: SignInOverlay, ways: Int) -> CGFloat {
        let apple: CGFloat = overlay == .signIn ? 44 + Spacing.s12 : 0
        let rows = CGFloat(ways) * 72 + CGFloat(max(0, ways - 1)) * MenuRow.spacing
        return Spacing.s12 + apple + rows + Spacing.s24
    }
}
