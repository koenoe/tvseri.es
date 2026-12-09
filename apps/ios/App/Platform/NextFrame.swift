import QuartzCore

/// Waits for the display's next frame: a state change made before the wait
/// is committed by then, so `PerfSignposts` intervals end on the frame that
/// draws them.
@MainActor
enum NextFrame {
    static func wait() async {
        await withCheckedContinuation { continuation in
            let tick = Tick(continuation)
            let link = CADisplayLink(target: tick, selector: #selector(Tick.fire))
            tick.link = link
            link.add(to: .main, forMode: .common)
        }
    }

    private final class Tick: NSObject {
        private var continuation: CheckedContinuation<Void, Never>?
        var link: CADisplayLink?

        init(_ continuation: CheckedContinuation<Void, Never>) {
            self.continuation = continuation
        }

        @objc func fire() {
            // The link retains its target until it's invalidated.
            link?.invalidate()
            link = nil
            continuation?.resume()
            continuation = nil
        }
    }
}
