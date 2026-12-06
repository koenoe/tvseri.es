import CoreGraphics
import Testing
@testable import tvseries

/// The hero shade's one recipe: the same fractions at every size, and the
/// side tint growing with the box's shape.
struct HeroShadeRecipeTests {
    @Test func lengthsScaleWithTheHero() {
        let small = HeroShadeRecipe(.show, size: CGSize(width: 466, height: 520))
        let large = HeroShadeRecipe(.show, size: CGSize(width: 951, height: 669))
        #expect(small.reach == 200)
        #expect(small.blur == 44)
        #expect(abs(large.reach / 669 - small.reach / 520) < 0.0001)
        #expect(small.mask == large.mask)
    }

    @Test(arguments: [
        (CGSize(width: 466, height: 520), 0.0),
        (CGSize(width: 500, height: 500), 0.0),
        (CGSize(width: 700, height: 600), 0.5),
        (CGSize(width: 800, height: 600), 1.0),
        (CGSize(width: 951, height: 560), 1.0),
    ])
    func theSideTintFollowsTheBoxsShape(_ size: CGSize, _ strength: Double) {
        #expect(abs(HeroShadeRecipe.sideStrength(size) - strength) < 0.0001)
    }
}
