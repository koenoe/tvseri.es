import SwiftUI

/// The system adds the bottom safe area under the fitted detent.
enum FittedSheet {
    /// Content beyond the limit scrolls inside the sheet.
    enum Limit: Equatable {
        case opening
        case points(CGFloat)
    }

    static func openingBar(for pose: Pose) -> CGFloat {
        pose == .tall ? 74 : 70
    }

    static func sideInset(for pose: Pose) -> CGFloat {
        pose == .tall ? Spacing.s8 : 0
    }

    static func width(in window: CGFloat, pose: Pose) -> CGFloat {
        window - 2 * sideInset(for: pose)
    }

    /// Before the title bar appears the grabber alone takes 16 pt.
    nonisolated static func height(content: CGSize, bar: CGFloat, openingWidth: CGFloat) -> CGFloat? {
        guard !openingWidth.movedPastAPoint(to: content.width), bar > 16 else { return nil }
        return content.height + bar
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
        limit: FittedSheet.Limit = .points(.infinity),
        onClose: @escaping () -> Void
    ) -> some View {
        FittedSheetBody(content: self, title: title, expands: expands, limit: limit, onClose: onClose)
            // A regular presenter still presents a compact sheet. Size and
            // draw it with the same traits from the first layout pass.
            .environment(\.horizontalSizeClass, .compact)
    }
}

private struct FittedSheetBody<Content: View>: View {
    let content: Content
    let title: Text
    let expands: Bool
    let limit: FittedSheet.Limit
    let onClose: () -> Void

    @Environment(\.self) private var environment
    @State private var estimate = SheetEstimate()
    @State private var measured: CGFloat?
    @State private var settled = false

    var body: some View {
        let initial = estimate.size(of: content, in: environment)
        let opening = initial.height
        // Changing a detent while UIKit moves to a different presentation
        // during a fold can stall layout (bb710872a).
        let measuring = limit != .opening && environment.pose.tabBarAtFoot(windowSafeTop: environment.windowSafeTop)
        // Only the settled inline bar counts. A large title can add 52 pt
        // during presentation, even to a sheet with no title.
        let height = settled && measuring ? measured ?? opening : opening
        let fit: FittedSheetDetents.Fit = switch limit {
        case .opening: .init(height: opening, expands: expands)
        case .points(let cap): .init(height: min(height, cap), expands: expands || height > cap)
        }
        NavigationStack {
            ScrollView {
                content
            }
            .modifier(CardScrollPosition(enabled: limit == .opening))
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .containerBackground(.clear, for: .navigation)
            // Read both together. An alignment anchor would pad the
            // top inset to the sheet itself.
            .onScrollGeometryChange(for: CGFloat?.self) { geometry in
                FittedSheet.height(content: geometry.contentSize, bar: geometry.contentInsets.top, openingWidth: initial.width)
            } action: { _, next in
                if measuring, let next { measured = next }
            }
            .sheetChrome(title, onClose: onClose)
        }
        .onPresentationSettled { settled = true }
        .modifier(FittedSheetDetents(fit: fit))
        .duoSheetPlacement()
    }
}

extension EnvironmentValues {
    @Entry var cardScrollEdge: Edge = .bottom
}

/// The first page starts at its answers. A page switch chooses a new edge,
/// then a reader who scrolls owns the position until the next switch.
struct CardScrollPosition: ViewModifier {
    let enabled: Bool
    @Environment(\.cardScrollEdge) private var edge
    @State private var position = ScrollPosition(edge: .bottom)

    func body(content: Content) -> some View {
        if enabled {
            content
                .scrollPosition($position)
                .defaultScrollAnchor(.bottom, for: .initialOffset)
                .onScrollGeometryChange(for: CGFloat.self) { $0.contentSize.height } action: { _, _ in
                    // Finish opening at the answers if the synopsis lands late.
                    if edge == .bottom, !position.isPositionedByUser { position.scrollTo(edge: .bottom) }
                }
                .onChange(of: edge) { _, next in position.scrollTo(edge: next) }
        } else {
            content
        }
    }
}

/// SwiftUI reads the detents before laying out the scroll view. Size its
/// actual content once at the outset, including any cached answer.
private final class SheetEstimate {
    private var opening: CGSize?

    /// - Parameter environment: the sheet's own, for its type size and pose.
    func size(of content: some View, in environment: EnvironmentValues) -> CGSize {
        if let opening { return opening }
        let host = UIHostingController(rootView: content
            .fixedSize(horizontal: false, vertical: true)
            .environment(\.self, environment))
        host.safeAreaRegions = []
        let width = FittedSheet.width(in: environment.windowSize.width, pose: environment.pose)
        let size = host.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude))
        let fitted = size.height + FittedSheet.openingBar(for: environment.pose)
        let result = CGSize(width: width, height: fitted)
        opening = result
        return result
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

    /// What SwiftUI holds the sheet at.
    @State private var applied: Fit
    @State private var sheet = SheetHandle()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(fit: Fit) {
        self.fit = fit
        _applied = State(initialValue: fit)
    }

    func body(content: Content) -> some View {
        content
            .background { SheetFinder(handle: sheet) }
            .presentationDetents(applied.expands ? [.height(applied.height), .large] : [.height(applied.height)])
            .onChange(of: fit) { _, next in
                Self.apply(next, to: $applied, on: sheet.controller, reduceMotion: reduceMotion)
            }
    }

    private static func apply(_ fit: Fit, to applied: Binding<Fit>, on controller: UISheetPresentationController?, reduceMotion: Bool) {
        guard controller?.presentedViewController.isBeingDismissed != true else { return }
        let current = applied.wrappedValue
        // A passing large title can hide fractional rounding between the
        // opening and settled measurements. Compare with what is on screen.
        let grows = fit.height >= current.height + 1
        guard grows || (fit.expands && !current.expands) else { return }
        let fit = grows ? fit : Fit(height: current.height, expands: true)
        if let controller, !reduceMotion {
            let detent = UISheetPresentationController.Detent.Identifier("fitted-\(fit.height)")
            UIView.animate(DuoOverlayMotion.layout) {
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
