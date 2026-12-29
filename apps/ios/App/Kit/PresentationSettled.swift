import SwiftUI
import UIKit

extension View {
    /// Runs `action` once the presentation or push that shows this view has
    /// come to rest (its transition's end, or at once when nothing is
    /// moving), a frame later: work that would stall the main thread waits
    /// until no animation is running, instead of dropping the presentation's
    /// frames. `after`: how long a slide of SwiftUI's own takes, which no
    /// controller hears of.
    func onPresentationSettled(after slide: Duration = .zero, _ action: @escaping () -> Void) -> some View {
        background { PresentationSettledProbe { Task { @MainActor in
            if slide > .zero { try? await Task.sleep(for: slide) }
            action()
        } }.accessibilityHidden(true) }
    }
}

private struct PresentationSettledProbe: UIViewControllerRepresentable {
    let action: @MainActor () -> Void

    func makeUIViewController(context: Context) -> SettledController {
        SettledController(action: action)
    }

    func updateUIViewController(_ controller: SettledController, context: Context) {}
}

final class SettledController: UIViewController {
    private var action: (@MainActor () -> Void)?

    init(action: @escaping @MainActor () -> Void) {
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
        // has ended: the presented controller's coordinator says when it
        // does, or the navigation stack's (18 Dec: a push heard nothing, so
        // Connected apps did its unseen work in the middle of its own)
        if let transition = sequence(first: self as UIViewController, next: \.parent).lazy.compactMap(\.transitionCoordinator).first {
            afterTransition { completion in
                transition.animate(alongsideTransition: nil) { _ in completion() }
            }
        } else {
            fire()
        }
    }

    func afterTransition(_ register: (@escaping @MainActor () -> Void) -> Bool) {
        // A transition already finishing can refuse the completion.
        let queued = register { [weak self] in self?.fire() }
        if !queued { fire() }
    }

    /// After the transition's own completion has run
    private func fire() {
        guard let action else { return }
        self.action = nil
        DispatchQueue.main.async(execute: action)
    }
}
