import SwiftUI

/// One overlay host's sign-in actions (`DuoOverlayHost`): asked from inside
/// its overlay, sign-in starts only once that overlay has gone, as a sheet
/// can't be presented over another host's sheet. Its `actions` are made
/// once, so the environment value never changes as the host's overlays come
/// and go, and nothing that reads it draws again.
@MainActor
final class SignInHandoff {
    /// The actions from outside the host, kept current by its body.
    var outer = SignInActions(ask: {}, openOtherWays: {})
    /// Whether the host has an overlay up or leaving.
    var isBusy: () -> Bool = { false }
    var close: () -> Void = {}

    private(set) lazy var actions = SignInActions(
        owner: ObjectIdentifier(self),
        ask: { [unowned self] in hand { $0.ask() } },
        openOtherWays: { [unowned self] in hand { $0.openOtherWays() } }
    )

    private func hand(_ action: @escaping @MainActor (SignInActions) -> Void) {
        guard isBusy() else {
            action(outer)
            return
        }
        close()
        Task { @MainActor in
            // The dismissal's end isn't observable (`OverlayPresenter`), so
            // look for it every 50 ms, for 2 s at most.
            for _ in 0..<40 where isBusy() {
                try? await Task.sleep(for: .milliseconds(50))
            }
            action(outer)
        }
    }

    /// The host's body keeps the outside actions and its presenter current.
    func track<Target: DuoOverlay>(_ outer: SignInActions, presenter: OverlayPresenter<Target>) {
        self.outer = outer
        isBusy = { [weak presenter] in
            guard let presenter else { return false }
            return presenter.activeTarget != nil || presenter.isDismissing
        }
        close = { [weak presenter] in presenter?.close() }
    }
}
