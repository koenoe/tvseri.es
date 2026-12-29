import SwiftUI

/// The system adds the bottom safe area under the fitted detent.
enum FittedSheet {
    case duo, phone

    static var presentation: Self {
        let window = UIApplication.shared.activeKeyWindow
        let vertical = window?.windowScene?.traitCollection.verticalBarEdge ?? .unspecified
        let divided = window?.reservedRegions(kind: .division, options: .includeInactive).isEmpty == false
        return vertical != .unspecified || divided ? .duo : .phone
    }

    /// Even correcting 4 pt in the rise exposes the sheet material.
    var inlineBar: CGFloat { self == .duo ? 74 : 70 }

    /// The Duo lays out inside its margins. A standard phone sheet
    /// uses the full width up to the system's form width.
    func width(in window: CGFloat) -> CGFloat {
        self == .duo ? window - 2 * Spacing.s8 : min(window, 540)
    }
}

extension CGFloat {
    /// Whether `next` is a point or more away: a real change, not the
    /// rounding of a fractional layout.
    nonisolated func movedPastAPoint(to next: CGFloat) -> Bool {
        abs(next - self) >= 1
    }
}

extension View {
    /// Use the same content for the first detent and the live scroll view.
    /// Only a sheet still on screen may resize during a change of pose.
    func fittedSheet(
        _ title: Text = Text(verbatim: ""),
        expands: Bool = false,
        limit: CGFloat = .infinity,
        measuring: Bool = true,
        resizing: Animation? = nil,
        onClose: @escaping () -> Void
    ) -> some View {
        FittedSheetBody(content: self, title: title, expands: expands, limit: limit, measuring: measuring, resizing: resizing, onClose: onClose)
            // A regular presenter still presents a compact sheet. Size and
            // draw it with the same traits from the first layout pass.
            .environment(\.horizontalSizeClass, .compact)
    }
}

private struct FittedSheetBody<Content: View>: View {
    let content: Content
    let title: Text
    let expands: Bool
    let limit: CGFloat
    let measuring: Bool
    let resizing: Animation?
    let onClose: () -> Void

    @Environment(\.self) private var environment
    @State private var estimate = SheetEstimate()
    @State private var measured: CGFloat?

    var body: some View {
        let inlineBar = estimate.presentation.inlineBar
        let height = measured ?? estimate.height(of: content, in: environment)
        let fit = FittedSheetDetents.Fit(height: min(height, limit), expands: expands || height > limit)
        NavigationStack {
            ScrollView {
                content
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .containerBackground(.clear, for: .navigation)
            // Only measure with the inline bar in place. Earlier passes
            // can have zero width, just the grabber or a large title.
            // An alignment anchor would pad this inset to the sheet itself.
            .onScrollGeometryChange(for: CGFloat?.self) { geometry in
                let bar = geometry.contentInsets.top
                guard abs(bar - inlineBar) < 1 else { return nil }
                return geometry.contentSize.height + bar
            } action: { _, next in
                // Layout can return to the opening height in the same frame.
                // Compare with the last reading so it cancels pending growth.
                guard measuring, let next, measured?.movedPastAPoint(to: next) != false else { return }
                measured = next
            }
            .sheetChrome(title, onClose: onClose)
        }
        .modifier(FittedSheetDetents(fit: fit, resizing: resizing))
        .duoSheetPlacement()
    }
}

/// SwiftUI reads the detents before laying out the scroll view. Size its
/// actual content once at the outset, including any cached answer.
private final class SheetEstimate {
    private(set) lazy var presentation = FittedSheet.presentation
    private var height: CGFloat?

    /// - Parameter environment: the sheet's own, for its type size and pose.
    func height(of content: some View, in environment: EnvironmentValues) -> CGFloat {
        if let height { return height }
        let host = UIHostingController(rootView: content
            .fixedSize(horizontal: false, vertical: true)
            .environment(\.self, environment))
        host.safeAreaRegions = []
        let width = presentation.width(in: environment.windowSize.width)
        let size = host.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude))
        let fitted = size.height + presentation.inlineBar
        height = fitted
        return fitted
    }
}

/// SwiftUI steps a detent change even inside an animation and drops a
/// second change during presentation. Grow after the rise through
/// UIKit before updating SwiftUI.
private struct FittedSheetDetents: ViewModifier {
    struct Fit: Equatable {
        let height: CGFloat
        let expands: Bool
    }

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
                guard next.height > applied.height || next.expands != applied.expands || handle.waiting != nil else { return }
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
                    Self.apply(next, to: binding, on: handle.controller, resizing)
                }
            }
    }

    private static func apply(_ fit: Fit, to applied: Binding<Fit>, on controller: UISheetPresentationController?, _ resizing: Animation?) {
        let current = applied.wrappedValue
        guard fit.height > current.height || (fit.height == current.height && fit.expands && !current.expands) else { return }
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
