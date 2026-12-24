import SwiftUI

/// A held-tall sheet sized to its content (DESIGN.md, Sheets): its scroll
/// view measures the content with the bar over it (`measuresFittedSheet`),
/// and the sheet takes that height (`fittedSheetDetents`), an estimate
/// before it; the system adds the bottom safe area under it.
enum FittedSheet {
    /// The bar before the sheet has measured itself: the Duo's, its grabber
    /// band (16) and inline title bar (58), in every pose. The bar is the
    /// device's, so it's measured: an iPhone 18 Pro's is 70. A constant 66
    /// left every fitted sheet on the Duo 8 short (16 Dec).
    static let barEstimate: CGFloat = 74

    /// The grabber's band over a sheet's content before its title bar is
    /// in: a measure under it alone isn't the sheet's height
    static let grabberBand: CGFloat = 16
}

extension CGFloat {
    /// Whether `next` is a point or more away: a real change, not the
    /// rounding of a fractional layout.
    nonisolated func movedPastAPoint(to next: CGFloat) -> Bool {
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
    /// the second, so the sheet stepped when the series landed). The two in
    /// one reading: measured apart, an old content met a new bar (24 Dec:
    /// a decade's card 58 short). Only a move of a point or more counts: the
    /// height resizes the sheet, and a sub-point write would send the layout
    /// round again for good. Read by `fittedSheetDetents`. Not with `defaultScrollAnchor(_:for:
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

    /// On the sheet's root: the height `measured` (`measuresFittedSheet`),
    /// or before it `estimate` (the content's height from its own metrics
    /// plus `FittedSheet.barEstimate`), so the sheet rises at its height;
    /// with `expands` it can be drawn up to `.large` too. A later change
    /// (the data landing, a page swapped in) springs with `resizing`
    /// (`FittedSheetDetents`); nil, it snaps.
    func fittedSheetDetents(measured: CGFloat, estimate: CGFloat, expands: Bool = false, resizing: Animation?) -> some View {
        modifier(FittedSheetDetents(fit: .init(height: measured > 0 ? measured : estimate, expands: expands), resizing: resizing))
    }
}

/// A fitted sheet's height, one detent (and `.large` where it expands).
/// SwiftUI applies a changed detent unanimated, whatever the transaction (16
/// Dec: the welcome card stepped 19 pt in one frame on each page swap; moving
/// it by selection between two detents also stepped, and dropping the old one
/// sent the sheet to its large height). So a change moves the sheet's own
/// `UISheetPresentationController` first, in `resizing`, and only then
/// hands SwiftUI the same height, which then moves nothing. A change
/// while the sheet rises waits for the rise to end and springs: the sheet
/// rises at its estimate and glides to its measure after (9bfbca758).
/// SwiftUI's own change inside the rise stepped it, early as late (16 Dec:
/// 10 pt in one frame, the card's facts landing at the rise's end; 17 Dec:
/// 500 to 531 in one frame, the series landing early under a busy main
/// thread, on main too).
///
/// With no `resizing` the measure goes to SwiftUI at once when it's a few
/// points off the estimate (an iPhone whose bar isn't the Duo's). Once: it
/// drops a second change in the rise (24 Dec: the synopsis stayed 140 too
/// tall). Any other waits for the rise's end: most are the content before it
/// has the sheet's width, and it's back at its height a pass later.
private struct FittedSheetDetents: ViewModifier {
    struct Fit: Equatable {
        let height: CGFloat
        let expands: Bool
    }

    /// The most a device's bar is off `FittedSheet.barEstimate`.
    private static let barDifference: CGFloat = 8

    let fit: Fit
    let resizing: Animation?

    /// What SwiftUI holds the sheet at.
    @State private var applied: Fit
    @State private var sheet = SheetHandle()

    init(fit: Fit, resizing: Animation?) {
        self.fit = fit
        self.resizing = resizing
        _applied = State(initialValue: fit)
    }

    func body(content: Content) -> some View {
        content
            .background { SheetFinder(handle: sheet) }
            .presentationDetents(applied.expands ? [.height(applied.height), .large] : [.height(applied.height)])
            .onChange(of: fit) { _, next in
                let handle = sheet
                guard let controller = handle.controller, let rise = controller.presentedViewController.transitionCoordinator else {
                    Self.apply(next, to: $applied, on: handle.controller, resizing)
                    return
                }
                if resizing == nil, !handle.changedInRise, abs(next.height - applied.height) <= Self.barDifference {
                    handle.changedInRise = true
                    handle.waiting = nil
                    applied = next
                    return
                }
                // An animation of ours inside the rise broke it (16 Dec:
                // 489 down to 431, up, then a snap to 478).
                let queued = handle.waiting != nil
                handle.waiting = next
                guard !queued else { return }
                let binding = $applied
                let resizing = resizing
                // After the rise has fully ended: a move in its completion
                // landed unanimated, then SwiftUI put its own height back
                // (16 Dec: 488 to 478 in one frame, back, then a glide).
                let queuedForEnd = rise.animate(alongsideTransition: nil) { _ in
                    DispatchQueue.main.async {
                        guard let fit = handle.waiting else { return }
                        handle.waiting = nil
                        Self.apply(fit, to: binding, on: handle.controller, resizing)
                    }
                }
                if !queuedForEnd {
                    handle.waiting = nil
                    applied = next
                }
            }
    }

    private static func apply(_ fit: Fit, to applied: Binding<Fit>, on controller: UISheetPresentationController?, _ resizing: Animation?) {
        if let controller, let resizing {
            let detent = UISheetPresentationController.Detent.Identifier("fitted-\(fit.height)")
            UIView.animate(resizing) {
                let isLarge = fit.expands && controller.selectedDetentIdentifier == .large
                controller.detents = [.custom(identifier: detent) { _ in fit.height }] + (fit.expands ? [.large()] : [])
                if !isLarge { controller.selectedDetentIdentifier = detent }
                controller.containerView?.layoutIfNeeded()
            }
        }
        applied.wrappedValue = fit
    }
}

/// The sheet a fitted sheet's content sits in, once it's in a window.
private final class SheetHandle {
    weak var controller: UISheetPresentationController?
    /// A height that came late in the rise, for its end.
    var waiting: FittedSheetDetents.Fit?
    /// SwiftUI has had the one change it takes in the rise.
    var changedInRise = false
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
