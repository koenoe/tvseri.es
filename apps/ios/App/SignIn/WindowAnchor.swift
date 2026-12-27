import AuthenticationServices
import UIKit

/// The shell can replace a sheet or popover at any size change. UIKit dismisses
/// its children too, without necessarily answering the authorization request.
/// Give the system its own presenter in the same scene for the whole request.
@MainActor
final class WindowAnchor: UIWindow, ASWebAuthenticationPresentationContextProviding, ASAuthorizationControllerPresentationContextProviding {
    private static var current: WindowAnchor?
    private var onLoss: (() -> Void)?
    private var cancel: (() -> Void)?
    private var presented = false

    /// One request owns the anchor. Its callback and a silent dismissal
    /// compete for the same answer, so neither can finish a later request.
    static func present<Value: Sendable>(
        _ start: (WindowAnchor, @escaping @MainActor (Result<Value?, any Error>) -> Void) -> Void
    ) async throws -> Value? {
        guard current == nil,
              let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
                .first(where: { $0.activationState == .foregroundActive }) else { return nil }
        let source = scene.keyWindow
        let anchor = WindowAnchor(windowScene: scene)
        anchor.overrideUserInterfaceStyle = source?.traitCollection.userInterfaceStyle ?? .unspecified
        NotificationCenter.default.addObserver(anchor, selector: #selector(disconnected), name: UIScene.didDisconnectNotification, object: scene)
        current = anchor
        defer {
            NotificationCenter.default.removeObserver(anchor, name: UIScene.didDisconnectNotification, object: scene)
            anchor.cancel = nil
            anchor.close(restoring: source)
            current = nil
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
        show { session.cancel() }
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

    override func didAddSubview(_ subview: UIView) {
        super.didAddSubview(subview)
        if rootViewController?.presentedViewController != nil { presented = true }
    }

    override func willRemoveSubview(_ subview: UIView) {
        super.willRemoveSubview(subview)
        // UIKit clears the presenting relationship after removing the view.
        // A resize can move views without ending the presentation.
        guard presented, let anchor = Self.current, anchor === self else { return }
        Task { @MainActor in
            if anchor.rootViewController?.presentedViewController == nil { anchor.disconnected() }
        }
    }

    @objc private func disconnected() {
        guard let onLoss else { return }
        onLoss()
        cancel?()
    }

    private func close(restoring source: UIWindow?) {
        // A normal callback can arrive during the system's dismissal.
        if let coordinator = rootViewController?.presentedViewController?.transitionCoordinator,
           coordinator.animate(alongsideTransition: nil, completion: { _ in self.detach(restoring: source) }) { return }
        detach(restoring: source)
    }

    private func detach(restoring source: UIWindow?) {
        if isKeyWindow, let source, !source.isHidden { source.makeKey() }
        isHidden = true
        windowScene = nil
    }
}
