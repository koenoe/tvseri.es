import SwiftUI

/// The web's `PANEL_GLASS` (`bg-white/9 backdrop-blur-[14px]`): the frosted
/// panel of the series page's content layer, the Seen-before card and the
/// cast's "+N" circle. When a hero backdrop context is provided (`SeriesHero`),
/// blurs the aligned hero shade directly with a true 14 pt Gaussian blur under
/// 9% white — zero UIKit tinting, zero Liquid Glass bubble rims, identical to
/// Safari's `backdrop-filter: blur(14px)`. Falls back to `.ultraThinMaterial`
/// outside a hero context, and to solid `#2a2f30` with Reduce Transparency.
struct PanelGlass: ViewModifier {
    enum Look: Hashable {
        /// True 14 pt Gaussian frosted glass + white/9; solid with Reduce Transparency.
        case automatic
        /// Always solid: Reduce Transparency's look, for its snapshot.
        case solid
    }

    struct Backdrop: Equatable, Sendable {
        let backdrop: String
        let color: String
        let height: CGFloat
        let frame: CGRect
    }

    nonisolated static let heroSpace = "tvseries.panelGlass.hero"

    let shape: AnyShape

    @Environment(\.panelGlassLook) private var look
    @Environment(\.panelGlassBackdrop) private var backdrop
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    func body(content: Content) -> some View {
        content.background { fill }
    }

    @ViewBuilder private var fill: some View {
        switch reduceTransparency ? Look.solid : look {
        case .automatic:
            if let hero = backdrop, hero.frame.width > 0 {
                GeometryReader { proxy in
                    let local = proxy.frame(in: .named(Self.heroSpace))
                    let coverHeight = max(hero.frame.height, local.maxY - hero.frame.minY + 40)
                    ZStack(alignment: .top) {
                        Color(ink: hero.color)
                        HeroShade(kind: .show, backdrop: hero.backdrop, color: hero.color, height: hero.height)
                    }
                    .frame(width: hero.frame.width, height: coverHeight, alignment: .top)
                    .blur(radius: 14, opaque: true)
                    .offset(x: hero.frame.minX - local.minX, y: hero.frame.minY - local.minY)
                }
                .drawingGroup(opaque: true)
                .overlay(shape.fill(.white.opacity(0.09)))
                .clipShape(shape)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            } else {
                shape.fill(.ultraThinMaterial)
                    .overlay(shape.fill(.white.opacity(0.09)))
            }
        case .solid:
            shape.fill(Self.solid)
        }
    }

    /// DESIGN.md, Materials: glass under Reduce Transparency.
    static let solid = Color(red: 0x2a / 255, green: 0x2f / 255, blue: 0x30 / 255)
}

extension EnvironmentValues {
    /// Which look `PanelGlass` draws: Reduce Transparency's solid one for a
    /// snapshot (the setting itself can't be set from a test).
    @Entry var panelGlassLook = PanelGlass.Look.automatic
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
