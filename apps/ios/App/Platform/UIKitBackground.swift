import Core
import UIKit

/// Background time from UIKit: a task assertion for the length of the work.
/// When the system ends the time early, the assertion is released at once (as
/// UIKit requires) and the work may be suspended; the auth server's reuse
/// window covers a refresh cut off that way.
struct UIKitBackground: BackgroundActivity {
    func run<T: Sendable>(_ name: String, _ work: () async -> T) async -> T {
        let assertion = await BackgroundAssertion(name: name)
        let result = await work()
        await assertion.end()
        return result
    }
}

@MainActor
private final class BackgroundAssertion {
    private var id = UIBackgroundTaskIdentifier.invalid

    init(name: String) {
        id = UIApplication.shared.beginBackgroundTask(withName: name) { [weak self] in
            self?.end()
        }
    }

    func end() {
        guard id != .invalid else { return }
        UIApplication.shared.endBackgroundTask(id)
        id = .invalid
    }
}
