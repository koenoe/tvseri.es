import Testing
@testable import tvseries

/// The frost's tints are the web's (DESIGN.md, Surfaces): `BAR_GLASS`
/// white/3 on the Up next bar, `GlassPill` white/6 on the pill.
/// `GlassBakeSnapshotTests` holds the blur under them to the live one, but
/// draws its reference with the same tint, so the numbers are held here.
@MainActor
struct WebGlassTintTests {
    @Test func theBarAndPillTintsAreTheWebs() {
        #expect(WebGlass.barTintOpacity == 0.03)
        #expect(WebGlass.pillTintOpacity == 0.06)
    }
}
