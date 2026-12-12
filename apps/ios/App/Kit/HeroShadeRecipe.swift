import CoreGraphics

/// The hero shade's one recipe for every pose (owner, 6 Dec: C). The web
/// (`components/background/heroShade.ts`, RECIPE) switches from a phone to a
/// desktop recipe at 768, a width the Duo crosses live as it unfolds, so the
/// app keeps the phone's mask and glow everywhere, scaled to the hero box,
/// and adds the desktop's left side tint at a strength that follows the
/// window's shape: none held upright (closed, open tall: the web's phone
/// recipe, as production draws it at those widths), full from 4:3 landscape.
/// The window, not the hero box: the Spotlight's box is wider than tall even
/// held tall, where the full tint washed the art (owner, 7 Dec). Every length
/// is a fraction of the hero's height, so a pose change rescales the shade
/// rather than swapping it.
nonisolated struct HeroShadeRecipe: Equatable {
    /// `[alpha, at]` stops, `at` from 0 to 1 along the gradient.
    typealias Stops = [Stop]

    nonisolated struct Stop: Equatable {
        let alpha: Double
        let at: Double
    }

    let kind: HeroShade.Kind
    /// The hero's height (the sharp art's), at least 1.
    let height: CGFloat
    /// The sharp art's mask over the hero's height (the web phone's).
    let mask: Stops
    /// How far the ambient glow runs past the hero's foot.
    let reach: CGFloat
    /// The header tint (the colour at half brightness): its middle stop and its end.
    let headerMid: CGFloat
    let headerEnd: CGFloat
    /// Over the ambient: clear this far above the hero's foot, the colour at
    /// 55% this far below it, the colour itself at the ambient's foot.
    let fadeAbove: CGFloat
    let fadeBelow: CGFloat
    /// The ambient's blur.
    let blur: CGFloat
    /// The desktop's left tint, at full strength; `sideStrength` scales it.
    let side: Stops
    /// 0 in a portrait window, rising to 1 at 4:3 landscape.
    let sideStrength: Double

    /// The recipe for a hero `height` tall in a window of `window`.
    init(_ kind: HeroShade.Kind, height heroHeight: CGFloat, window: CGSize) {
        let height = max(heroHeight, 1)
        self.kind = kind
        self.height = height
        // The web phone's values are pixels on its phone band (show 520,
        // spotlight 470): turned into fractions of that band, then of this box.
        let band: CGFloat
        switch kind {
        case .show:
            band = 520
            mask = Self.stops([(1, 0), (1, 42), (0.5, 64), (0, 90)])
            reach = height * 200 / band
            side = Self.stops([(0.78, 0), (0.6, 22), (0.3, 44), (0, 66)])
        case .spotlight:
            band = 470
            mask = Self.stops([(1, 0), (1, 46), (0.55, 68), (0, 92)])
            reach = height * 220 / band
            side = Self.stops([(0.55, 0), (0.3, 28), (0, 55)])
        }
        headerMid = height * 56 / band
        headerEnd = height * 130 / band
        fadeAbove = height * 120 / band
        fadeBelow = height * 80 / band
        // The phone's 44 px blur on its band, relative to the box.
        blur = height * 44 / band
        sideStrength = Self.sideStrength(window)
    }

    /// The ambient's box: the hero and the glow's reach under it.
    var box: CGFloat {
        height + reach
    }

    /// The ink over the ambient, along the box: clear `fadeAbove` over the
    /// hero's foot, 55% `fadeBelow` under it, the ink itself at the foot.
    var fade: Stops {
        [
            Stop(alpha: 0, at: max(0, (height - fadeAbove) / box)),
            Stop(alpha: 0.55, at: (height + fadeBelow) / box),
            Stop(alpha: 1, at: 1),
        ]
    }

    // MARK: - The veil

    // The art used to dissolve into the ambient through `mask`, an offscreen
    // pass on every frame: `art·m + U·(1−m)`, where U is the ambient under
    // its ink `fade` (g). The same comes out of plain layers: the art drawn
    // bare over U, then the ambient again at `veilAlpha` (baked into a small
    // copy of its bitmap, `HeroVeil`) and the ink at `veilInk` (a gradient).
    // Both are functions of the height on the art, 0 at its top, 1 at its
    // foot.

    /// The mask's alpha `y` down the art.
    func maskAlpha(atArt y: Double) -> Double {
        Self.alpha(mask, at: y)
    }

    /// The ink fade's alpha `y` down the art.
    func fadeAlpha(atArt y: Double) -> Double {
        Self.alpha(fade, at: y * height / box)
    }

    /// The ambient's alpha over the bare art: `(1−g)(1−m) / (1 − g(1−m))`.
    func veilAlpha(atArt y: Double) -> Double {
        let m = maskAlpha(atArt: y)
        let g = fadeAlpha(atArt: y)
        let cover = 1 - g * (1 - m)
        // Only where the ink covers everything (g = 1, m = 0); the ambient
        // under it doesn't show.
        guard cover > 1e-9 else { return 1 }
        return (1 - g) * (1 - m) / cover
    }

    /// The ink's alpha over the veiled art: `g·(1−m)`.
    func veilInk(atArt y: Double) -> Double {
        fadeAlpha(atArt: y) * (1 - maskAlpha(atArt: y))
    }

    /// `veilInk` as gradient stops down the art: every corner of either
    /// ramp, and enough between them that the curve their product makes
    /// stays within a tenth of an 8-bit level.
    var veilInkStops: Stops {
        let corners = mask.map(\.at) + fade.map { $0.at * box / height }
        let grid = (0...Self.veilSteps).map { Double($0) / Double(Self.veilSteps) }
        let places = Set((corners + grid).filter { $0 >= 0 && $0 <= 1 }).sorted()
        return places.map { Stop(alpha: veilInk(atArt: $0), at: $0) }
    }

    private static let veilSteps = 64

    /// Before the ambient's bake: the art fades into the ink alone, which
    /// is what the page shows behind the hero.
    var bareVeil: Stops {
        mask.map { Stop(alpha: 1 - $0.alpha, at: $0.at) }
    }

    /// `stops` at `at`, held flat past both ends, as `LinearGradient` draws them.
    static func alpha(_ stops: Stops, at: Double) -> Double {
        guard let first = stops.first, let last = stops.last else { return 0 }
        if at <= first.at { return first.alpha }
        if at >= last.at { return last.alpha }
        for (low, high) in zip(stops, stops.dropFirst()) where at <= high.at {
            let span = high.at - low.at
            guard span > 0 else { return high.alpha }
            return low.alpha + (high.alpha - low.alpha) * (at - low.at) / span
        }
        return last.alpha
    }

    /// 0 for a window as tall as it is wide or taller, 1 from 4:3 landscape,
    /// linear between, so the tint grows as the Duo turns wide with no step.
    static func sideStrength(_ size: CGSize) -> Double {
        guard size.height > 0 else { return 0 }
        let aspect = Double(size.width / size.height)
        return min(max((aspect - 1) / (4.0 / 3.0 - 1), 0), 1)
    }

    private static func stops(_ pairs: [(Double, Double)]) -> Stops {
        pairs.map { Stop(alpha: $0.0, at: $0.1 / 100) }
    }
}
