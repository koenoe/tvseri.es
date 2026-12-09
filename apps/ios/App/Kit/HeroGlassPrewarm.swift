import SwiftUI

extension View {
    /// Bakes the hero's frosted glass (`HeroGlass`) as soon as the hero is
    /// laid out, when a frosted panel may show over it (the Seen-before
    /// card), so the panel is frosted on its first frame.
    func prewarmHeroGlass(_ hero: PanelGlass.Backdrop, when wanted: Bool) -> some View {
        modifier(HeroGlassPrewarm(hero: hero, wanted: wanted))
    }
}

private struct HeroGlassPrewarm: ViewModifier {
    let hero: PanelGlass.Backdrop
    let wanted: Bool

    @Environment(\.windowSize) private var window
    @Environment(\.displayScale) private var displayScale
    @Environment(\.glassBlur) private var blur

    func body(content: Content) -> some View {
        let plan = wanted && hero.frame.width > 0 ? HeroGlass.plan(hero, window: window, displayScale: displayScale, blur: blur) : nil
        content.task(id: plan?.key) {
            guard let plan, GlassBake.cached(plan.key) == nil else { return }
            _ = await GlassBake.bake(plan.key, make: plan.make)
        }
    }
}
