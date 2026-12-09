import SwiftUI
import UIKit

/// Hosts `SearchOverlay` inside a dedicated transparent overlay `UIWindow` so
/// focusing Search's text field never makes a first responder inside the main
/// `TabView` / `UINavigationController` window or shifts background scroll views.
struct SearchWindowHost<Content: View>: UIViewRepresentable {
    let isPresented: Bool
    let reduceMotion: Bool
    /// Search's window has faded out and gone: what waits for it (Watch
    /// history asked for from a result) can come now.
    var onDismissed: () -> Void = {}
    @ViewBuilder let content: () -> Content

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> HostAnchorView {
        let view = HostAnchorView()
        view.backgroundColor = .clear
        view.isHidden = true
        view.onMoveToWindow = { [weak coordinator = context.coordinator] mainWindow in
            coordinator?.attach(mainWindow: mainWindow)
        }
        return view
    }

    func updateUIView(_ uiView: HostAnchorView, context: Context) {
        context.coordinator.update(
            mainWindow: uiView.window,
            isPresented: isPresented,
            reduceMotion: reduceMotion,
            onDismissed: onDismissed,
            content: content()
        )
    }

    static func dismantleUIView(_ uiView: HostAnchorView, coordinator: Coordinator) {
        coordinator.teardown()
    }

    /// The overlay window's root controller. The keyboard stays out of its
    /// safe area: `SearchOverlay` already pads the card by the keyboard's
    /// overlap, and SwiftUI's own avoidance moved its root up on top of that
    /// (the card floated ~140 pt above the keyboard with Recent up), even
    /// through `.ignoresSafeArea(.all)`.
    static func makeHostingController(_ content: Content) -> UIHostingController<Content> {
        let controller = UIHostingController(rootView: content)
        controller.safeAreaRegions = .container
        controller.view.backgroundColor = .clear
        controller.view.isOpaque = false
        return controller
    }

    @MainActor
    final class HostAnchorView: UIView {
        var onMoveToWindow: ((UIWindow?) -> Void)?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            onMoveToWindow?(window)
        }
    }

    @MainActor
    final class Coordinator {
        private var overlayWindow: UIWindow?
        private var hostController: UIHostingController<Content>?
        private weak var mainWindow: UIWindow?
        private var latestContent: Content?
        private var pendingPresented = false
        private var pendingReduceMotion = false
        private var generation = 0
        private var dismissGeneration = 0
        private var onDismissed: () -> Void = {}

        func attach(mainWindow: UIWindow?) {
            self.mainWindow = mainWindow
            if pendingPresented, mainWindow != nil {
                scheduleSync()
            }
        }

        func update(
            mainWindow: UIWindow?,
            isPresented: Bool,
            reduceMotion: Bool,
            onDismissed: @escaping () -> Void,
            content: Content
        ) {
            self.onDismissed = onDismissed
            if let mainWindow {
                self.mainWindow = mainWindow
            }
            latestContent = content
            pendingPresented = isPresented
            pendingReduceMotion = reduceMotion
            // Coalesce UIWindow / UIHostingController updates outside SwiftUI's
            // updateUIView attribute pass so two windows never cycle graphs.
            scheduleSync()
        }

        func teardown() {
            generation &+= 1
            dismissGeneration &+= 1
            pendingPresented = false
            if let overlayWindow {
                overlayWindow.endEditing(true)
                overlayWindow.isHidden = true
                overlayWindow.rootViewController = nil
            }
            overlayWindow = nil
            hostController = nil
            mainWindow?.makeKey()
        }

        private func scheduleSync() {
            generation &+= 1
            let token = generation
            DispatchQueue.main.async { [weak self] in
                MainActor.assumeIsolated {
                    guard let self, self.generation == token else { return }
                    self.sync()
                }
            }
        }

        private func sync() {
            if pendingPresented {
                present(reduceMotion: pendingReduceMotion)
            } else {
                dismiss(reduceMotion: pendingReduceMotion)
            }
        }

        private func present(reduceMotion: Bool) {
            guard let mainWindow,
                  let scene = mainWindow.windowScene,
                  let content = latestContent else {
                return
            }

            dismissGeneration &+= 1

            if let overlayWindow, let hostController {
                overlayWindow.frame = mainWindow.frame
                hostController.rootView = content
                overlayWindow.isHidden = false
                overlayWindow.isUserInteractionEnabled = true
                if !overlayWindow.isKeyWindow {
                    overlayWindow.makeKeyAndVisible()
                }
            } else {
                let controller = SearchWindowHost.makeHostingController(content)

                let window = UIWindow(windowScene: scene)
                window.frame = mainWindow.frame
                window.windowLevel = .normal + 1
                window.backgroundColor = .clear
                window.isOpaque = false
                window.alpha = 0
                window.rootViewController = controller
                window.makeKeyAndVisible()

                overlayWindow = window
                hostController = controller
            }

            if overlayWindow?.alpha != 1 {
                let duration: TimeInterval = reduceMotion ? 0 : 0.24
                UIView.animate(
                    withDuration: duration,
                    delay: 0,
                    options: [.curveEaseOut, .beginFromCurrentState, .allowUserInteraction]
                ) { [weak self] in
                    self?.overlayWindow?.alpha = 1
                }
            }
        }

        private func dismiss(reduceMotion: Bool) {
            guard let overlayWindow else {
                onDismissed()
                return
            }
            overlayWindow.isUserInteractionEnabled = false
            overlayWindow.endEditing(true)
            mainWindow?.makeKey()

            dismissGeneration &+= 1
            let dismissToken = dismissGeneration
            let duration: TimeInterval = reduceMotion ? 0 : 0.24

            UIView.animate(
                withDuration: duration,
                delay: 0,
                options: [.curveEaseOut, .beginFromCurrentState, .allowUserInteraction]
            ) {
                overlayWindow.alpha = 0
            } completion: { [weak self] _ in
                MainActor.assumeIsolated {
                    guard let self,
                          !self.pendingPresented,
                          self.dismissGeneration == dismissToken else {
                        return
                    }
                    self.overlayWindow?.isHidden = true
                    self.overlayWindow?.rootViewController = nil
                    self.overlayWindow = nil
                    self.hostController = nil
                    self.onDismissed()
                }
            }
        }
    }
}
