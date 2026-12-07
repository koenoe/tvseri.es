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
        #expect(small.blur == 44)
        #expect(abs(large.reach / 669 - small.reach / 520) < 0.0001)
        #expect(small.mask == large.mask)
    }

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
}
