import Foundation

/// The one rule for every mark control (an eye, a pill, a scope eye, the
/// season line), the web's `pressGate.ts`: a press starts one write, and
/// nothing else is pressed by accident while it is out. Marking moves
/// things: the Next up pill redraws for the next episode in the same spot,
/// a reflowed tile's eye lands where the finger just was. So:
///
/// - The second (third…) tap of a multi-tap is never a press, wherever it
///   lands and however fast the first write settled (`taps > 1`).
/// - A control is inert while its own write is out (`Key`: the episode, the
///   scope, or the series' Next up for controls that follow it), so an
///   impatient tap can't press it again.
/// - A touch at the spot of a press whose write is still out is refused: a
///   double-tap the system counts as two single taps can't press what slid
///   in there.
///
/// The control re-arms when the write settles (or fails). Presses on other
/// controls elsewhere go through at once, so quick marks still merge into
/// one toast. VoiceOver, Full Keyboard Access and menu presses have no spot
/// (`Info` nil or `taps` 0).
@MainActor
public final class PressGate {
    /// The one gate every mark control asks.
    public static let shared = PressGate()

    /// What the gate needs from the touch that pressed: where it was, in
    /// window points, and the system's tap count (`UITouch.tapCount`, the
    /// web's `detail`; 0 for a press with no touch).
    public struct Info: Sendable, Equatable {
        public var x: Double
        public var y: Double
        public var taps: Int

        public init(x: Double, y: Double, taps: Int) {
            self.x = x
            self.y = y
            self.taps = taps
        }
    }

    /// Which control a press belongs to.
    public enum Key: Hashable, Sendable {
        /// A control that follows the series' Next up (the wall's pill, a
        /// lane row's eye, Catching up's chips).
        case next(series: Int)
        /// A Paused row's Snooze and Stop watching: the row folds out and
        /// the next one's buttons slide up under the finger.
        case paused(series: Int)
        case episode(series: Int, Episode.Ref)
        /// A season's eye, or the whole series' (`season` nil).
        case scope(series: Int, season: Int?)
    }

    private struct Press {
        let id: UUID
        let key: Key
        let x: Double
        let y: Double
        let pointer: Bool
    }

    /// How close a touch must be to a pending one to count as the same spot.
    static let spot: Double = 12

    private var pending: [Press] = []

    public init() {}

    /// Runs `run` for this press unless the rule above refuses it. `run`
    /// starts the write and hands back its task (nil when there was nothing
    /// to write); the control stays inert until that task ends. True when
    /// it ran.
    @discardableResult
    public func press(_ key: Key, _ info: Info?, run: () -> Task<Void, Never>?) -> Bool {
        if let info, info.taps > 1 {
            return false
        }
        let pointer = info?.taps == 1
        if pending.contains(where: { $0.key == key || (pointer && Self.sameSpot($0, info)) }) {
            return false
        }
        guard let write = run() else { return true }
        let press = Press(id: UUID(), key: key, x: info?.x ?? 0, y: info?.y ?? 0, pointer: pointer)
        pending.append(press)
        Task { @MainActor [weak self] in
            await write.value
            self?.pending.removeAll { $0.id == press.id }
        }
        return true
    }

    /// Tests: forget every pending press.
    public func reset() {
        pending.removeAll()
    }

    private static func sameSpot(_ press: Press, _ info: Info?) -> Bool {
        guard press.pointer, let info else { return false }
        return hypot(press.x - info.x, press.y - info.y) <= spot
    }
}
