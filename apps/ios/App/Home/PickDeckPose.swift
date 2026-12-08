import CoreGraphics

/// Where each poster of Pick one's fan sits (the web's `pick/deck.ts`):
/// - **rest**: the pick in front (`scale = 1`, `brightness = 1`), the others
///   fanned half to each side, shrinking (`1 - away * 0.1`), curving inward
///   (`offset * 118 - sign * away² * 8`), tilted `offset * 5°`, and dimmed
///   progressively (`0.6`, `0.525`, `0.45`), centred vertically (`y = 0`).
/// - **shuffle**: a loose pile around the centre, different every roll (`seed`).
nonisolated struct PickDeckPose: Equatable {
    var x: CGFloat
    var y: CGFloat
    var rotation: Double
    var scale: CGFloat
    /// 1 − the poster's brightness: the black shade over it.
    var shade: Double
    var zIndex: Double

    /// How far card `k` sits from the pick: 0 in front, ±1, ±2, ±3 behind.
    static func offset(pick: Int, card: Int, count: Int) -> Int {
        guard count > 0 else { return 0 }
        var offset = ((card - pick) % count + count) % count
        if Double(offset) > Double(count) / 2 {
            offset -= count
        }
        return offset
    }

    static func rest(pick: Int, card: Int, count: Int, fanSpread: CGFloat = 1) -> PickDeckPose {
        let offset = Self.offset(pick: pick, card: card, count: count)
        let away = abs(offset)
        let sign: CGFloat = offset == 0 ? 0 : (offset > 0 ? 1 : -1)
        let baseX = CGFloat(offset) * 118 - sign * CGFloat(away * away) * 8
        let scale: CGFloat = away == 0 ? 1 : max(0.6, 1 - CGFloat(away) * 0.1)
        let brightness: Double = away == 0 ? 1 : max(0.45, 0.6 - Double(away - 1) * 0.075)
        return PickDeckPose(
            x: baseX * fanSpread,
            y: 0,
            rotation: Double(offset) * 5,
            scale: scale,
            shade: 1 - brightness,
            zIndex: Double(10 - away)
        )
    }

    /// Web's `shufflePose`: loose pile around the centre (`180 × 270` card coordinates).
    static func shuffle(card: Int, seed: Int) -> PickDeckPose {
        let jitter = ((card * 37 + seed * 13) % 9) - 4
        let y = (((card * 17 + seed) % 7) - 3) * 4
        let brightness = 0.55 + Double((card * 5 + seed) % 4) * 0.08
        return PickDeckPose(
            x: CGFloat(jitter * 9),
            y: CGFloat(y),
            rotation: Double(jitter * 3),
            scale: 0.86,
            shade: 1 - brightness,
            zIndex: Double(card)
        )
    }

    /// `nextPick`: any card but the current one.
    static func next(after current: Int, count: Int, random: Double) -> Int {
        guard count > 1 else { return current }
        let step = 1 + Int(random * Double(count - 1))
        return (current + step) % count
    }
}
