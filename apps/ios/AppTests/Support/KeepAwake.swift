import Foundation

/// Holds a core at work while a test times the main thread, as a finger on
/// the screen does on a phone. Between two taps a Mac's cores clock down, so
/// one and the same tap (32 to 38 million instructions, sixteen of each) took
/// 7 to 9 ms with this and 7 to 26 without: the clock's time, not the app's.
/// Start it before the last `settle`: a core takes a moment to speed up.
nonisolated final class KeepAwake: @unchecked Sendable {
    private let lock = NSLock()
    private var running = true

    init() {
        let thread = Thread { [self] in
            while lock.withLock({ running }) {}
        }
        thread.qualityOfService = .userInteractive
        thread.start()
    }

    func stop() { lock.withLock { running = false } }
}
