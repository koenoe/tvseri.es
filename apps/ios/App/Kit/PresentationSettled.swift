import SwiftUI
import UIKit

extension View {
    /// Runs `action` once the presentation that shows this view has come to
    /// rest (its transition's end, or at once when nothing is moving), a
    /// frame later: work that would stall the main thread waits until no
    /// animation is running, instead of dropping the presentation's frames.
    func onPresentationSettled(_ action: @escaping () -> Void) -> some View {
        background { PresentationSettledProbe(action: action).accessibilityHidden(true) }
    }
}

private struct PresentationSettledProbe: UIViewControllerRepresentable {
    let action: () -> Void

    func makeUIViewController(context: Context) -> SettledController {
        SettledController(action: action)
    }

    func updateUIViewController(_ controller: SettledController, context: Context) {}
}

private final class SettledController: UIViewController {
    private var action: (() -> Void)?

    init(action: @escaping () -> Void) {
        self.action = action
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    override func loadView() {
        let view = UIView()
        view.isUserInteractionEnabled = false
        self.view = view
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard action != nil else { return }
        // A child appears with its presentation, before the cover's slide
        // has ended: the presented controller's coordinator says when it does
        if let transition = presentedAncestor?.transitionCoordinator {
            transition.animate(alongsideTransition: nil) { [weak self] _ in self?.fire() }
        } else {
            fire()
        }
    }

    /// The controller the presentation moves: the top of this one's parents
    private var presentedAncestor: UIViewController? {
        var top: UIViewController = self
        while let parent = top.parent { top = parent }
        return top
    }

    /// After the transition's own completion has run
    private func fire() {
        guard let action else { return }
        self.action = nil
        DispatchQueue.main.async(execute: action)
    }
}
