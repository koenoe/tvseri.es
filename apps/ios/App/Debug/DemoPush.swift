#if DEMO
import Core
import Foundation
import Synchronization

/// iOS's notifications in the demo: no question on screen, no phone
/// registered. On from the start, so nothing asks unless a test wants it
/// (`-TVSPush unasked|denied`); its question is answered with yes. `-TVSPush
/// ios` is iOS itself, to see a message arrive (`xcrun simctl push`).
nonisolated final class DemoPush: PushSystem {
    let service = PushService.sandbox
    private let says: Mutex<PushPermission>

    init(_ says: PushPermission = .on) {
        self.says = Mutex(says)
    }

    static func fromLaunchArguments(_ arguments: [String]) -> any PushSystem {
        guard let index = arguments.firstIndex(of: "-TVSPush"), arguments.indices.contains(index + 1) else { return DemoPush() }
        return switch arguments[index + 1] {
        case "unasked": DemoPush(.unasked)
        case "denied": DemoPush(.denied)
        case "ios": ApplePush()
        default: DemoPush()
        }
    }

    func permission() async -> PushPermission {
        says.withLock { $0 }
    }

    func ask() async -> PushPermission {
        says.withLock { $0 = .on }
        return .on
    }

    func register() async {}
    func unregister() async {}
    func clearBadge() async {}
}
#endif
