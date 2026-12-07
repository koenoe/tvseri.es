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
