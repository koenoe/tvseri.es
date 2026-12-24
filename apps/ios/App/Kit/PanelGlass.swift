import SwiftUI

/// The web's `PANEL_GLASS` (`bg-white/9 backdrop-blur-[14px]`): the frosted
/// panel of the series page's content layer, the Seen-before card and the
/// cast's "+N" circle. Under a hero (`SeriesHero` hands it the backdrop) it
/// shows the hero blurred 14 pt under 9% white, baked once (`HeroGlass`)
/// rather than blurred live on every scroll frame: zero UIKit tinting, zero
/// Liquid Glass rims, as Safari's `backdrop-filter: blur(14px)` draws it.
/// Elsewhere `.ultraThinMaterial`.
struct PanelGlass: ViewModifier {
    nonisolated struct Backdrop: Equatable, Sendable {
        let backdrop: String
        let color: String
        let height: CGFloat
        let frame: CGRect
    }

    nonisolated static let heroSpace = "tvseries.panelGlass.hero"
    /// The web's `backdrop-blur-[14px]`.
    nonisolated static let blurRadius: CGFloat = 14

    let shape: AnyShape

    @Environment(\.panelGlassBackdrop) private var backdrop

    func body(content: Content) -> some View {
        content.background { fill }
    }

    @ViewBuilder private var fill: some View {
        if let hero = backdrop, hero.frame.width > 0 {
            GeometryReader { proxy in
                let local = proxy.frame(in: .named(Self.heroSpace))
                HeroGlass(hero: hero, cover: max(hero.frame.height, local.maxY - hero.frame.minY + 40))
                    .offset(x: hero.frame.minX - local.minX, y: hero.frame.minY - local.minY)
            }
            .overlay(shape.fill(.white.opacity(0.09)))
            .clipShape(shape)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        } else {
            shape.fill(.ultraThinMaterial)
                .overlay(shape.fill(.white.opacity(0.09)))
        }
    }
}

extension EnvironmentValues {
    /// The hero art behind content-layer frosted panels, aligned via
    /// `PanelGlass.heroSpace`.
    @Entry var panelGlassBackdrop: PanelGlass.Backdrop? = nil
}

extension View {
    /// The content layer's frosted panel (`PanelGlass`) behind this view.
    func panelGlass(in shape: some Shape) -> some View {
        modifier(PanelGlass(shape: AnyShape(shape)))
    }
}
