import CoreGraphics
import Testing
@testable import tvseries

/// The hero shade's one recipe: the same fractions at every size, and the
/// side tint growing with the window's shape.
struct HeroShadeRecipeTests {
    @Test func lengthsScaleWithTheHero() {
        let small = HeroShadeRecipe(.show, height: 520, window: CGSize(width: 466, height: 678))
        let large = HeroShadeRecipe(.show, height: 669, window: CGSize(width: 951, height: 669))
        #expect(small.reach == 200)
        #expect(abs(large.reach / 669 - small.reach / 520) < 0.0001)
        #expect(small.mask == large.mask)
    }

    /// None in an upright or square window (d45aebaf4).
    @Test(arguments: [
        (CGSize(width: 466, height: 678), 0.0),
        (CGSize(width: 669, height: 951), 0.0),
        (CGSize(width: 500, height: 500), 0.0),
        (CGSize(width: 700, height: 600), 0.5),
        (CGSize(width: 800, height: 600), 1.0),
        (CGSize(width: 951, height: 669), 1.0),
    ])
    func theSideTintFollowsTheWindowsShape(_ size: CGSize, _ strength: Double) {
        #expect(abs(HeroShadeRecipe.sideStrength(size) - strength) < 0.0001)
    }

    /// Held tall the Spotlight's box is wider than tall (669 × 500) but the
    /// window isn't: no side tint, as the web's phone recipe at that width.
    @Test func theSpotlightHeldTallHasNoSideTint() {
        let recipe = HeroShadeRecipe(.spotlight, height: 500, window: CGSize(width: 669, height: 951))
        #expect(recipe.sideStrength == 0)
    }

    // MARK: - The veil (no mask on the art)

    /// The art used to dissolve into the ambient through a mask, an
    /// offscreen pass every frame: `art·m + U·(1−m)`, U the ambient under
    /// its ink fade. Drawing the art bare, then the ambient at `veilAlpha`
    /// and the ink at `veilInk` over it, composes to the same, at every
    /// height and through the art's fade-in (`f`).
    @Test(arguments: [HeroShade.Kind.show, .spotlight])
    func theVeilComposesToTheMaskedArt(_ kind: HeroShade.Kind) {
        let recipe = HeroShadeRecipe(kind, height: 600, window: CGSize(width: 669, height: 951))
        let samples: [(art: Double, ambient: Double, ink: Double)] = [(1, 0, 0.3), (0, 1, 0.6), (0.2, 0.9, 0), (0.7, 0.1, 1)]
        for step in 0...200 {
            let y = Double(step) / 200
            let m = HeroShadeRecipe.alpha(recipe.mask, at: y)
            let g = HeroShadeRecipe.alpha(recipe.fade, at: y * recipe.height / recipe.box)
            let a1 = recipe.veilAlpha(atArt: y)
            let a2 = recipe.veilInk(atArt: y)
            for value in samples {
                let under = value.ambient * (1 - g) + value.ink * g
                for f in [0.0, 0.4, 1.0] {
                    let masked = under * (1 - m * f) + value.art * m * f
                    let art = under * (1 - f) + value.art * f
                    let veiled = (art * (1 - a1) + value.ambient * a1) * (1 - a2) + value.ink * a2
                    #expect(abs(masked - veiled) < 1e-9, "\(kind) y \(y) f \(f): \(masked) vs \(veiled)")
                }
            }
        }
    }

    /// The veil's ink is one gradient: its stops follow `g·(1−m)` to a
    /// tenth of an 8-bit level.
    @Test(arguments: [HeroShade.Kind.show, .spotlight])
    func theVeilInkStopsFollowTheProduct(_ kind: HeroShade.Kind) {
        for height in [400.0, 520, 669, 788] {
            let recipe = HeroShadeRecipe(kind, height: height, window: CGSize(width: 951, height: 669))
            for step in 0...1000 {
                let y = Double(step) / 1000
                let drawn = HeroShadeRecipe.alpha(recipe.veilInkStops, at: y)
                #expect(abs(drawn - recipe.veilInk(atArt: y)) < 0.0004, "\(kind) \(height) y \(y)")
            }
        }
    }

    /// Before the ambient has a bake, the art fades into the ink alone: the
    /// mask turned over.
    @Test func theBareVeilIsTheMaskTurnedOver() {
        let recipe = HeroShadeRecipe(.show, height: 520, window: CGSize(width: 466, height: 678))
        for step in 0...100 {
            let y = Double(step) / 100
            let bare = HeroShadeRecipe.alpha(recipe.bareVeil, at: y)
            #expect(abs(bare - (1 - HeroShadeRecipe.alpha(recipe.mask, at: y))) < 1e-12)
        }
    }

    /// Stops read as `LinearGradient` draws them: held flat past both ends.
    @Test func stopsHoldPastTheirEnds() {
        let stops: HeroShadeRecipe.Stops = [.init(alpha: 0.2, at: 0.25), .init(alpha: 0.8, at: 0.75)]
        #expect(HeroShadeRecipe.alpha(stops, at: 0) == 0.2)
        #expect(HeroShadeRecipe.alpha(stops, at: 1) == 0.8)
        #expect(abs(HeroShadeRecipe.alpha(stops, at: 0.5) - 0.5) < 1e-12)
    }
}
