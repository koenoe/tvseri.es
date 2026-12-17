import SwiftUI

/// The passes' motion (spec §3): the springs and curves every pass, its
/// wallet and the parts that follow them share. Only transform and
/// opacity move, apart from a pass's height (`move`).
enum PassMotion {
    /// Rows close, the wallet makes room, the stack reorders, a pass grows
    static let move = Animation.spring(response: 0.30, dampingFraction: 1.0)
    /// A pass being issued: the one long move
    static let hero = Animation.spring(response: 0.44, dampingFraction: 0.9)
    /// About how long `hero` takes to settle: the light starts at 42% of it
    static let heroSettles: Double = 0.39
    /// A pill or a toast arriving
    static let pop = Animation.spring(response: 0.24, dampingFraction: 0.82)

    /// cubic-bezier(0.23, 1, 0.32, 1)
    static func easeOut(_ duration: Double) -> Animation {
        .timingCurve(0.23, 1, 0.32, 1, duration: duration)
    }

    /// Under Reduce Motion every move is a crossfade: in 220 ms, out 160
    static let reducedIn = Animation.easeOut(duration: 0.22)
    static let reducedOut = Animation.easeOut(duration: 0.16)
}
