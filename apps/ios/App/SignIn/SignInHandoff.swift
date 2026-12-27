import SwiftUI

/// One overlay host's sign-in actions (`DuoOverlayHost`): asked from inside
/// its overlay, sign-in starts only once that overlay has gone, as a sheet
/// can't be presented over another host's sheet. Its `actions` are made
/// once, so the environment value never changes as the host's overlays come
/// and go, and nothing that reads it draws again.
@MainActor
final class SignInHandoff {
    /// The actions from outside the host, kept current by its body.
    private var outer = SignInActions(ask: {}, openOtherWays: {})
    /// Closes the host's overlay, then runs the action once it has gone.
    private var closeThen: (@escaping @MainActor () -> Void) -> Void = { $0() }

    private(set) lazy var actions = SignInActions(
        owner: ObjectIdentifier(self),
        ask: { [unowned self] in hand { $0.ask() } },
        openOtherWays: { [unowned self] in hand { $0.openOtherWays() } }
    )

    /// Kept alive until the action has run: its host can go first.
    private func hand(_ action: @escaping @MainActor (SignInActions) -> Void) {
        closeThen { action(self.outer) }
    }

    /// The host's body keeps the outside actions and its presenter current.
    func track<Target: DuoOverlay>(_ outer: SignInActions, presenter: OverlayPresenter<Target>) {
        self.outer = outer
        closeThen = { [weak presenter] action in
            guard let presenter else { return action() }
            presenter.close(then: action)
        }
    }
}
