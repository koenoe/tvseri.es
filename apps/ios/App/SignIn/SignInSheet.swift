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
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.displayScale) private var displayScale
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
            // `RemoteSheet` measures its keys), once the bar is in: the passes
            // before it lay the rows out at no width (1,439 pt tall on the
            // Duo), then without the bar, and each was a detent (16 Dec).
            .onScrollGeometryChange(for: CGFloat.self) { geometry in
                geometry.contentInsets.top > 0 ? (geometry.contentSize.height + geometry.contentInsets.top).rounded(.up) : 0
            } action: { _, next in
                if next > 0, measuredHeight.movedPastAPoint(to: next) { measuredHeight = next }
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

    /// Before the measure, the content as its rows lay it out (`estimate`)
    /// under the Duo's bar: the measure lands after the sheet has started to
    /// rise, so an estimate off by a point is a jump on the way up (16 Dec:
    /// every way counted as two lines, 33 pt too tall).
    private var detents: Set<PresentationDetent> {
        if measuredHeight > 0 { return [.height(measuredHeight)] }
        return [FittedSheet.detent(content: Self.estimate(overlay, config: model.config.signIn, typeSize: typeSize, displayScale: displayScale), bar: FittedSheet.barEstimate)]
    }

    /// The content's height at `typeSize` on a screen of `displayScale`,
    /// every name on one line: Apple's button and 12 under it where the
    /// prompt offers it, each way's row (two lines where it has a detail)
    /// `MenuRow.spacing` apart, inside the body's 12 above and 24 below,
    /// rounded up as the measure is.
    static func estimate(_ overlay: SignInOverlay, config: SignInConfig, typeSize: DynamicTypeSize, displayScale: CGFloat) -> CGFloat {
        let ways = config.otherWays
        let apple: CGFloat = overlay == .signIn && config.offersApple ? CapsuleSize.md.scaledHeight(at: typeSize) + Spacing.s12 : 0
        let rows = ways.reduce(0) { $0 + MenuRow.height(withLine: $1.detail != nil, typeSize: typeSize, displayScale: displayScale) }
        let gaps = CGFloat(max(0, ways.count - 1)) * MenuRow.spacing
        return (Spacing.s12 + apple + rows + gaps + Spacing.s24).rounded(.up)
    }
}
