import SwiftUI

/// A held-tall sheet sized to its content (DESIGN.md, Sheets): the content
/// measures itself (`measuresSheetContent`), the sheet its bar
/// (`measuresSheetBar`), and it takes a height detent of the two
/// (`SheetFit`); the system adds the bottom safe area under it. Each sheet
/// keeps its own rule for `.large` and for before a measure. A sheet whose
/// height changes once it's up (Sign in, the welcome's series card) measures
/// its scroll view with the bar in it (`measuresFittedSheet`) and takes
/// `fittedSheetDetents`: an estimate first, then each height sprung to.
enum FittedSheet {
    /// The bar before the sheet has measured its own: the Duo's, its
    /// grabber band (16) and inline title bar (58), in every pose. The bar
    /// is the device's, so it's measured: an iPhone 18 Pro's is 70. A
    /// constant 66 left every fitted sheet on the Duo 8 short (16 Dec).
    static let barEstimate: CGFloat = 74

    /// The grabber's band over a sheet's content before its title bar is
    /// in: a measure under it alone isn't the sheet's height
    static let grabberBand: CGFloat = 16
}

/// What a fitted sheet has measured of itself. The passes before its title
/// bar is in lay the content out at no width (a list without its rows) under
/// the grabber's band alone, and a detent set from one stays: SwiftUI drops
/// the next one while the sheet rises (24 Dec: a decade's card 58 short, the
/// season list without a row). So nothing counts until the bar is in.
struct SheetFit: Equatable {
    var content: CGFloat = 0
    /// Nothing until the title bar is in.
    var measuredBar: CGFloat = 0

    var bar: CGFloat { measuredBar > 0 ? measuredBar : FittedSheet.barEstimate }

    /// The sheet's height over its bottom safe area, on `estimate` points of
    /// content until it has measured itself.
    func height(estimate: @autoclosure () -> CGFloat) -> CGFloat {
        (measuredBar > 0 && content > 0 ? content : estimate()) + bar
    }
}

extension View {
    /// Writes this view's height into `fit` (none: measures for no one).
    /// Only a move of a point or more counts: the height resizes the sheet,
    /// and a sub-point write would send the layout round again for good.
    func measuresSheetContent(_ fit: Binding<SheetFit>?) -> some View {
        onGeometryChange(for: CGFloat.self) { $0.size.height } action: { next in
            guard let fit, fit.wrappedValue.content.movedPastAPoint(to: next) else { return }
            fit.wrappedValue.content = next
        }
        // Where the content sits in its sheet, for `FittedSheetTests`.
        .recordsSnapshotFrame("fitted-sheet-content")
    }

    /// Writes the bar over the sheet's content (its grabber band and title
    /// bar: the top safe area) into `fit`. On the root view of the sheet's
    /// `NavigationStack`.
    func measuresSheetBar(_ fit: Binding<SheetFit>) -> some View {
        onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.top } action: { next in
            guard next > FittedSheet.grabberBand, fit.wrappedValue.measuredBar.movedPastAPoint(to: next) else { return }
            fit.wrappedValue.measuredBar = next
        }
    }
}

extension CGFloat {
    /// Whether `next` is a point or more away: a real change, not the
    /// rounding of a fractional layout.
    func movedPastAPoint(to next: CGFloat) -> Bool {
        abs(next - self) >= 1
    }
}

extension View {
    /// On a fitted sheet's scroll view: writes its content and the bar over
    /// it, as the scroll view lays them out, into `height` (none: measures
    /// for no one). Only once the bar is in: the passes before it lay the
    /// content out at no width (1,439 pt tall on the Duo's sign-in), then
    /// without the bar, then under the grabber's band alone, and each was a
    /// detent (16 Dec; 17 Dec: the welcome card's 408 under the band, then
    /// 466 with the bar, flipped the detent mid-rise and SwiftUI dropped
    /// the second, so the sheet stepped when the series landed). Read by
    /// `fittedSheetDetents`. Not with `defaultScrollAnchor(_:for:
    /// .alignment)`: it pads the top inset out to the sheet, so the measure
    /// read the sheet's own height and a spring's overshoot ran it to its
    /// largest (16 Dec, the welcome card).
    /// `wholePoints` rounds the height up to a point, as the sign-in has
    /// always been; the welcome card fits its exact height, as signed off.
    func measuresFittedSheet(_ height: Binding<CGFloat>?, wholePoints: Bool = false) -> some View {
        onScrollGeometryChange(for: CGFloat.self) { geometry in
            guard geometry.contentInsets.top > FittedSheet.grabberBand else { return 0 }
            let fit = geometry.contentSize.height + geometry.contentInsets.top
            return wholePoints ? fit.rounded(.up) : fit
        } action: { _, next in
            guard let height, next > 0, height.wrappedValue.movedPastAPoint(to: next) else { return }
            height.wrappedValue = next
        }
    }

    /// On the sheet's root: one detent, `measured` (`measuresFittedSheet`),
    /// or before it `estimate` (the content's height from its own metrics
    /// plus `FittedSheet.barEstimate`), so the sheet rises at its height.
    /// A later change (the data landing, a page swapped in) springs with
    /// `resizing` (`FittedSheetDetents`); nil, it snaps.
    func fittedSheetDetents(measured: CGFloat, estimate: CGFloat, resizing: Animation?) -> some View {
        modifier(FittedSheetDetents(measured: measured, estimate: estimate, resizing: resizing))
    }
}

/// A fitted sheet's one detent. SwiftUI applies a changed detent
/// unanimated, whatever the transaction (16 Dec: the welcome card stepped
/// 19 pt in one frame on each page swap; moving it by selection between
/// two detents also stepped, and dropping the old one sent the sheet to
/// its large height). So a change moves the sheet's own
/// `UISheetPresentationController` first, in `resizing`, and only then
/// hands SwiftUI the same height, which then moves nothing. A change
/// while the sheet rises waits for the rise to end and springs: the sheet
/// rises at its estimate and glides to its measure after (9bfbca758).
/// SwiftUI's own change inside the rise stepped it, early as late (16 Dec:
/// 10 pt in one frame, the card's facts landing at the rise's end; 17 Dec:
/// 500 to 531 in one frame, the series landing early under a busy main
/// thread, on main too).
private struct FittedSheetDetents: ViewModifier {
    let measured: CGFloat
    let estimate: CGFloat
    let resizing: Animation?

    /// The height SwiftUI holds the sheet at.
    @State private var applied: CGFloat
    @State private var sheet = SheetHandle()

    init(measured: CGFloat, estimate: CGFloat, resizing: Animation?) {
        self.measured = measured
        self.estimate = estimate
        self.resizing = resizing
        _applied = State(initialValue: measured > 0 ? measured : estimate)
    }

    private var target: CGFloat {
        measured > 0 ? measured : estimate
    }

    func body(content: Content) -> some View {
        content
            .background { SheetFinder(handle: sheet) }
            .presentationDetents([.height(applied)])
            .onChange(of: target) { _, next in
                guard let resizing, let controller = sheet.controller else {
                    applied = next
                    return
                }
                // An animation of ours inside the rise broke it (16 Dec:
                // 489 down to 431, up, then a snap to 478).
                if let rise = controller.presentedViewController.transitionCoordinator {
                    let queued = sheet.waiting != nil
                    sheet.waiting = next
                    guard !queued else { return }
                    let apply = $applied
                    let handle = sheet
                    // After the rise has fully ended: a move in its completion
                    // landed unanimated, then SwiftUI put its own height back
                    // (16 Dec: 488 to 478 in one frame, back, then a glide).
                    let queuedForEnd = rise.animate(alongsideTransition: nil) { _ in
                        DispatchQueue.main.async {
                            guard let height = handle.waiting else { return }
                            handle.waiting = nil
                            Self.move(controller, to: height, resizing)
                            apply.wrappedValue = height
                        }
                    }
                    if !queuedForEnd {
                        sheet.waiting = nil
                        applied = next
                    }
                    return
                }
                Self.move(controller, to: next, resizing)
                applied = next
            }
    }

    private static func move(_ controller: UISheetPresentationController, to height: CGFloat, _ resizing: Animation) {
        let detent = UISheetPresentationController.Detent.Identifier("fitted-\(height)")
        UIView.animate(resizing) {
            controller.detents = [.custom(identifier: detent) { _ in height }]
            controller.selectedDetentIdentifier = detent
            controller.containerView?.layoutIfNeeded()
        }
    }
}

/// The sheet a fitted sheet's content sits in, once it's in a window.
private final class SheetHandle {
    weak var controller: UISheetPresentationController?
    /// A height that came late in the rise, for its end.
    var waiting: CGFloat?
}

/// Finds the presented controller's sheet up the responder chain.
private struct SheetFinder: UIViewRepresentable {
    let handle: SheetHandle

    func makeUIView(context: Context) -> Probe {
        Probe(handle: handle)
    }

    func updateUIView(_ view: Probe, context: Context) {}

    final class Probe: UIView {
        let handle: SheetHandle

        init(handle: SheetHandle) {
            self.handle = handle
            super.init(frame: .zero)
            isUserInteractionEnabled = false
            isAccessibilityElement = false
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) {
            fatalError("init(coder:) is not supported")
        }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            guard window != nil else { return }
            var responder: UIResponder? = self
            while let next = responder?.next {
                if let controller = next as? UIViewController, let sheet = controller.sheetPresentationController {
                    handle.controller = sheet
                    return
                }
                responder = next
            }
        }
    }
}
