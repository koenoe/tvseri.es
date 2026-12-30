#if DEMO
import Core
import SwiftUI
import os

/// XCUIApplication.launch waits for idle, past the first second of Home.
/// Replay the deceleration from the first window, even under the splash.
struct DemoHomeFlick: UIViewRepresentable {
    static let enabled = ProcessInfo.processInfo.arguments.contains("-TVSDemo")
        && ProcessInfo.processInfo.arguments.contains("-TVSDemoFirstFlick")

    func makeUIView(context: Context) -> Driver { Driver() }
    func updateUIView(_ view: Driver, context: Context) {}

    final class Driver: UIView {
        private let signposter = OSSignposter(subsystem: PerfSignposts.subsystem, category: PerfSignposts.category)
        private var interval: OSSignpostIntervalState?
        private weak var page: UIScrollView?
        private var launch: OSSignpostIntervalState?
        private var start = 0.0
        private var origin: CGFloat = 0
        private var distance: CGFloat = 0
        private var link: CADisplayLink?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            guard window != nil else {
                link?.invalidate()
                return
            }
            guard launch == nil else { return }
            launch = signposter.beginInterval("Home to first flick")
            Task { [weak self] in
                try? await Task.sleep(for: .milliseconds(1200))
                self?.begin()
            }
        }

        private func begin() {
            guard let window, let launch else { return }
            func feeds(_ view: UIView) -> [UIScrollView] {
                if let scroll = view as? UIScrollView, scroll.contentSize.height > scroll.bounds.height * 2 {
                    return [scroll]
                }
                return view.subviews.flatMap { feeds($0) }
            }
            guard let scroll = feeds(window).max(by: { $0.contentSize.height < $1.contentSize.height }) else {
                preconditionFailure("Home did not appear before the first flick")
            }
            page = scroll
            origin = scroll.contentOffset.y
            distance = min(1500, scroll.contentSize.height - scroll.bounds.height - origin)
            let display = CADisplayLink(target: self, selector: #selector(advance))
            display.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
            link = display
            start = CACurrentMediaTime()
            signposter.endInterval("Home to first flick", launch)
            interval = signposter.beginAnimationInterval("First Home flick")
            display.add(to: .main, forMode: .common)
        }

        @objc private func advance(_ display: CADisplayLink) {
            // About 45 points in the first 60 Hz capture frame, then the
            // scroll view's normal decay per millisecond.
            let elapsed = display.targetTimestamp - start
            guard elapsed < 2, let page else {
                display.invalidate()
                if let interval { signposter.endInterval("First Home flick", interval) }
                let travel = (self.page?.contentOffset.y ?? origin) - origin
                precondition(travel > 500, "The demo did not scroll Home")
                return
            }
            let progress = 1 - pow(UIScrollView.DecelerationRate.normal.rawValue, elapsed * 1000)
            page.contentOffset.y = origin + distance * progress
        }
    }
}
#endif
