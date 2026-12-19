import SwiftUI
import UIKit

/// Temporarily disables interactive navigation pop and zoom-dismiss gestures on
/// the enclosing `UINavigationController` while an in-page overlay (`Cast &
/// crew`, `Synopsis`, `Remote`, `Episode`) is open, so scrolling or dragging
/// inside the overlay can never accidentally dismiss the underlying screen.
/// Settings locks it while Back goes to a place within its one page.
struct NavigationPopLock: UIViewControllerRepresentable {
    let locked: Bool
    /// The page was zoomed in, so its dismiss pan is locked too: told from
    /// the page's own pans by nothing, so it takes them all. False where the
    /// page has pans to keep (Settings' pull and edge swipe).
    var zooms = true

    func makeUIViewController(context: Context) -> LockController {
        LockController(zooms: zooms)
    }

    func updateUIViewController(_ controller: LockController, context: Context) {
        controller.setLocked(locked)
    }

    static func dismantleUIViewController(_ controller: LockController, coordinator: ()) {
        controller.setLocked(false)
    }
}

final class LockController: UIViewController {
    private let zooms: Bool
    private var locked = false
    private var disabledGestures: [UIGestureRecognizer] = []

    init(zooms: Bool) {
        self.zooms = zooms
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) isn't used") }

    override func loadView() {
        let view = UIView()
        view.backgroundColor = .clear
        view.isUserInteractionEnabled = false
        self.view = view
    }

    override func didMove(toParent parent: UIViewController?) {
        super.didMove(toParent: parent)
        apply()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        apply()
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        restore()
    }

    func setLocked(_ next: Bool) {
        guard locked != next || (next && disabledGestures.isEmpty) else { return }
        locked = next
        apply()
    }

    private func apply() {
        if locked, ownsTheStack {
            disablePopGestures()
        } else {
            restore()
        }
    }

    /// The gestures belong to the whole stack, so only the page on top may
    /// switch them off: a covered page's overlay (an open card, or one Debug
    /// reopens while an edge swipe brings the page back) would otherwise
    /// lock the page above it. Mid-transition the answer waits for the end.
    private var ownsTheStack: Bool {
        guard let nav = navigationController, let page = owningPage(in: nav) else { return false }
        if let transition = nav.transitionCoordinator {
            transition.animate(alongsideTransition: nil) { [weak self] _ in self?.apply() }
            return false
        }
        return nav.topViewController === page
    }

    /// The stack's entry holding this lock: the ancestor whose parent is the
    /// navigation controller.
    private func owningPage(in nav: UINavigationController) -> UIViewController? {
        var page: UIViewController? = self
        while let current = page, current.parent !== nav {
            page = current.parent
        }
        return page
    }

    private func disablePopGestures() {
        guard let nav = navigationController else { return }
        var targets: [UIGestureRecognizer] = []
        if let edge = nav.interactivePopGestureRecognizer {
            targets.append(edge)
        }
        if let content = nav.interactiveContentPopGestureRecognizer {
            targets.append(content)
        }
        // `.navigationTransition(.zoom)` installs UIPanGestureRecognizer(s) for
        // interactive zoom-dismiss on the navigation controller / pushed VC's
        // root view (distinct from SwiftUI's own gesture recognizer and any
        // `UIScrollView`'s pan gesture).
        let hostViews = zooms ? [nav.view, nav.topViewController?.view].compactMap { $0 } : []
        for hostView in hostViews {
            for gesture in hostView.gestureRecognizers ?? []
            where gesture is UIPanGestureRecognizer && !(gesture.view is UIScrollView) {
                if !targets.contains(where: { $0 === gesture }) {
                    targets.append(gesture)
                }
            }
        }
        for gesture in targets where gesture.isEnabled {
            gesture.isEnabled = false
            if !disabledGestures.contains(where: { $0 === gesture }) {
                disabledGestures.append(gesture)
            }
        }
    }

    private func restore() {
        for gesture in disabledGestures {
            gesture.isEnabled = true
        }
        disabledGestures.removeAll()
    }
}

/// Finds the on-screen `.global` frame of a UIKit toolbar button (such as `⋯`
/// inside `UINavigationBar` or the Duo's vertical chrome bar) by its
/// `accessibilityLabel`, so an in-page popover can anchor and morph directly
/// out of the exact button that was tapped.
@MainActor
enum ToolbarAnchorLookup {
    static func frame(accessibilityLabel target: String) -> CGRect {
        let windows = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .filter { $0.activationState == .foregroundActive }
            .flatMap(\.windows)
        for window in windows {
            if let match = find(in: window, label: target, depth: 0) {
                return match.convert(match.bounds, to: nil)
            }
        }
        return .zero
    }

    private static func find(in view: UIView, label: String, depth: Int) -> UIView? {
        guard depth < 14, !view.isHidden, view.alpha > 0.01 else { return nil }
        if view.accessibilityLabel == label, !view.bounds.isEmpty {
            return view
        }
        for child in view.subviews {
            if let match = find(in: child, label: label, depth: depth + 1) {
                return match
            }
        }
        return nil
    }
}
