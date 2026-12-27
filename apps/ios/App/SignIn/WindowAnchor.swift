import AuthenticationServices
import UIKit

/// The shell can replace a sheet or popover at any size change. UIKit dismisses
/// its children too, without necessarily answering the authorization request.
/// Give the system its own presenter in the same scene for the whole request.
@MainActor
final class WindowAnchor: UIWindow, ASWebAuthenticationPresentationContextProviding, ASAuthorizationControllerPresentationContextProviding {
    // Only one outstanding request. Its window can still be sliding away
    // when the next request starts (re-authentication, then a new passkey).
    private static var anchors: Set<WindowAnchor> = []
    private var onLoss: (() -> Void)?
    private var cancel: (() -> Void)?
    private var isBrowser = false
    private var presented = false

    static func present<Value: Sendable>(
        activationState: (UIWindowScene) -> UIScene.ActivationState = { $0.activationState },
        _ start: (WindowAnchor, @escaping @MainActor (Result<Value?, any Error>) -> Void) -> Void
    ) async throws -> Value? {
        guard !anchors.contains(where: { $0.onLoss != nil }) else { return nil }
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        guard let scene = scenes.first(where: { activationState($0) == .foregroundActive })
            ?? scenes.first(where: { activationState($0) == .foregroundInactive })
            ?? scenes.first else { return nil }
        let windows = scene.windows.filter { !$0.isHidden && $0.windowLevel == .normal && !($0 is WindowAnchor) }
        let source = windows.first(where: \.isKeyWindow) ?? windows.last
        let anchor = WindowAnchor(windowScene: scene)
        anchor.overrideUserInterfaceStyle = source?.traitCollection.userInterfaceStyle ?? .unspecified
        NotificationCenter.default.addObserver(anchor, selector: #selector(sceneDisconnected), name: UIScene.didDisconnectNotification, object: scene)
        anchors.insert(anchor)
        defer {
            anchor.cancel = nil
            if anchor.isKeyWindow, let source, !source.isHidden { source.makeKey() }
            // The platform can answer before it even starts dismissing.
            if anchor.isShowing {
                anchor.presented = true
            } else {
                anchor.detach()
            }
        }
        return try await withCheckedThrowingContinuation { continuation in
            let finish: @MainActor (Result<Value?, any Error>) -> Void = { [weak anchor] result in
                guard let anchor, anchor.onLoss != nil else { return }
                anchor.onLoss = nil
                continuation.resume(with: result)
            }
            anchor.onLoss = { finish(.success(nil)) }
            start(anchor, finish)
        }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        isBrowser = true
        return show { session.cancel() }
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        show { controller.cancel() }
    }

    private func show(cancel: @escaping () -> Void) -> UIWindow {
        if rootViewController == nil {
            self.cancel = cancel
            rootViewController = UIViewController()
            rootViewController?.view.backgroundColor = .clear
            makeKeyAndVisible()
        }
        return self
    }

    private var isShowing: Bool {
        windowScene != nil && rootViewController?.presentedViewController != nil
    }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        isShowing ? super.hitTest(point, with: event) : nil
    }

    override func didAddSubview(_ subview: UIView) {
        super.didAddSubview(subview)
        if isShowing { presented = true }
    }

    override func willRemoveSubview(_ subview: UIView) {
        super.willRemoveSubview(subview)
        // UIKit clears the presenting relationship after removing the view.
        // A resize can move views without ending the presentation.
        guard presented else { return }
        Task { @MainActor [weak self] in
            guard let self, presented, !isShowing else { return }
            presentationEnded()
        }
    }

    @objc private func sceneDisconnected() {
        windowScene = nil
        presentationEnded()
    }

    private func presentationEnded() {
        presented = false
        guard onLoss != nil else {
            detach()
            return
        }
        // A passkey provider can keep working outside this window.
        guard isBrowser || windowScene == nil else { return }
        // Give a late reply precedence only after the page or scene is gone.
        Task { @MainActor [weak self] in
            try? await Task.sleep(for: .milliseconds(500))
            guard let self, !isShowing, let onLoss else { return }
            onLoss()
            cancel?()
        }
    }

    private func detach() {
        guard Self.anchors.remove(self) != nil else { return }
        NotificationCenter.default.removeObserver(self, name: UIScene.didDisconnectNotification, object: windowScene)
        presented = false
        isHidden = true
        windowScene = nil
    }
}
