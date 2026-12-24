import Observation
import SwiftUI

/// Bridges `WelcomeUsernameStep` with `WelcomeCover`'s floating primary button
/// so Continue stays in one consistent place across all five steps.
@MainActor
@Observable
final class WelcomeUsernameAction {
    var disabled = false
    /// The username submitted in this Welcome run, so Back from Step 5
    /// before `saveProfile` settles still shows it; nil again once refused.
    var submittedUsername: String?
    @ObservationIgnored private(set) var ownerID: UUID?
    @ObservationIgnored private var onSubmit: (() -> Void)?

    func register(owner: UUID, submit: @escaping () -> Void) {
        ownerID = owner
        onSubmit = submit
    }

    func unregister(owner: UUID) {
        guard ownerID == owner else { return }
        ownerID = nil
        onSubmit = nil
    }

    func triggerSubmit() {
        onSubmit?()
    }
}
