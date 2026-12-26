import Core
import Synchronization

/// iOS's notifications as a log: what the app asked of them, in order.
final class RecordingPush: PushSystem {
    let service = PushService.sandbox
    private let state: Mutex<(says: PushPermission, answer: PushPermission, log: [String])>

    /// `says`: what iOS has now; `answer`: what the member answers its question
    init(_ says: PushPermission = .unasked, answer: PushPermission = .on) {
        state = Mutex((says, answer, []))
    }

    var log: [String] { state.withLock { $0.log } }

    /// The member changes it in iOS's own Settings
    func change(to permission: PushPermission) {
        state.withLock { $0.says = permission }
    }

    func permission() async -> PushPermission {
        state.withLock { $0.says }
    }

    func ask() async -> PushPermission {
        state.withLock {
            $0.log.append("ask")
            $0.says = $0.answer
            return $0.says
        }
    }

    func register() async { note("register") }
    func unregister() async { note("unregister") }
    func clearBadge() async { note("clear badge") }

    private func note(_ event: String) {
        state.withLock { $0.log.append(event) }
    }
}
