import CoreGraphics

/// Where each poster of Pick one's fan sits (the web's `deck.ts`, drawn at
/// the board's scale). At rest: the pick in front, the others fanned half to
/// each side, 46 apart, turned 4°, 9°, 14°, at 0.9 and dimmed to 0.55,
/// 12 lower (the board's fan). Shuffling: a loose pile around the middle,
/// different every roll (`seed`).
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

    static func rest(pick: Int, card: Int, count: Int) -> PickDeckPose {
        let offset = Self.offset(pick: pick, card: card, count: count)
        let away = abs(offset)
        let turns: [Double] = [0, 4, 9, 14]
        let turn = turns[min(away, turns.count - 1)]
        return PickDeckPose(
            x: CGFloat(offset) * 46,
            y: away == 0 ? 0 : 12,
            rotation: offset < 0 ? -turn : turn,
            scale: away == 0 ? 1 : 0.9,
            shade: away == 0 ? 0 : 0.45,
            zIndex: Double(10 - away)
        )
    }

    /// `shufflePose`, scaled to the board's 132 pt posters (the web's are 180).
    static func shuffle(card: Int, seed: Int) -> PickDeckPose {
        let scale = 132.0 / 180.0
        let jitter = ((card * 37 + seed * 13) % 9) - 4
        let y = (((card * 17 + seed) % 7) - 3) * 4
        let brightness = 0.55 + Double((card * 5 + seed) % 4) * 0.08
        return PickDeckPose(
            x: CGFloat(jitter * 9) * scale,
            y: CGFloat(y) * scale,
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
