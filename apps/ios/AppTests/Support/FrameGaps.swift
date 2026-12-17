import QuartzCore
import UIKit

/// Counts the display's frames from `init` to `stop()`: how many were drawn,
/// at what rate, and how many were missed (a gap of more than a frame and a
/// half between two).
@MainActor
final class FrameGaps: NSObject {
    struct Report {
        let frames: Int
        let rate: Double
        let dropped: Int
        /// Missed after the first gap: a change's own frame apart, the
        /// motion it starts
        let droppedAfterFirst: Int
        let longest: Duration
        /// Which gap was the longest, counted from the first: 0 is the
        /// frame the change itself lands in
        let longestAt: Int
        /// From `init` to the first frame: a main thread held before the
        /// first tick leaves no gap between two frames, so it is here
        let firstFrame: Duration
        /// Each missed gap: its place (from the first) and length, for a
        /// failure's message ("12: 34 ms")
        let drops: [(at: Int, ms: Int)]

        var dropsLine: String {
            drops.map { "\($0.at): \($0.ms) ms" }.joined(separator: ", ")
        }
    }

    private var link: CADisplayLink?
    private var last: CFTimeInterval?
    private var gaps: [CFTimeInterval] = []
    private var frameDuration: CFTimeInterval = 1.0 / 120
    private let started = CACurrentMediaTime()
    private var firstTick: CFTimeInterval?

    override init() {
        super.init()
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        link.add(to: .main, forMode: .common)
        self.link = link
    }

    func stop() -> Report {
        link?.invalidate()
        link = nil
        let longest = gaps.max() ?? 0
        return Report(
            frames: gaps.count,
            rate: 1 / frameDuration,
            dropped: gaps.filter { $0 > frameDuration * 1.5 }.count,
            droppedAfterFirst: gaps.dropFirst().filter { $0 > frameDuration * 1.5 }.count,
            longest: .nanoseconds(Int64(longest * 1_000_000_000)),
            longestAt: gaps.firstIndex(of: longest) ?? 0,
            firstFrame: .nanoseconds(Int64(((firstTick ?? started) - started) * 1_000_000_000)),
            drops: gaps.enumerated().filter { $0.element > frameDuration * 1.5 }.map { (at: $0.offset, ms: Int(($0.element * 1000).rounded())) }
        )
    }

    @objc private func tick(_ link: CADisplayLink) {
        let duration = link.targetTimestamp - link.timestamp
        if duration > 0 { frameDuration = duration }
        if firstTick == nil { firstTick = CACurrentMediaTime() }
        if let last { gaps.append(link.timestamp - last) }
        last = link.timestamp
    }
}
