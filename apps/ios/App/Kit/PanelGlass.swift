import SwiftUI

/// The web's `PANEL_GLASS` (`bg-white/9 backdrop-blur-[14px]`): the frosted
/// panel of the series page's content layer, the Seen-before card and the
/// cast's "+N" circle, so the page's glass reads as one material. Not Liquid
/// Glass (that stays on the floating layer): the standard ultra-thin
/// material under the web's white/9. Reduce Transparency draws it solid,
/// DESIGN.md's glass fallback (#2a2f30).
struct PanelGlass: ViewModifier {
    enum Look: Hashable {
        /// The material and its tint; solid with Reduce Transparency.
        case automatic
        /// Always solid: Reduce Transparency's look, for its snapshot.
        case solid
        #if DEBUG
        /// The snapshots' candidates and the bare art they're scored on.
        case plainMaterial, lightMaterial, none
        #endif
    }

    let shape: AnyShape

    @Environment(\.panelGlassLook) private var look
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    func body(content: Content) -> some View {
        content.background { fill }
    }

    @ViewBuilder private var fill: some View {
        switch reduceTransparency ? Look.solid : look {
        case .automatic:
            shape.fill(.ultraThinMaterial)
                .overlay(shape.fill(.white.opacity(0.09)))
        case .solid:
            shape.fill(Self.solid)
        #if DEBUG
        case .plainMaterial:
            shape.fill(.ultraThinMaterial)
        case .lightMaterial:
            shape.fill(.ultraThinMaterial)
                .environment(\.colorScheme, .light)
        case .none:
            EmptyView()
        #endif
        }
    }

    /// DESIGN.md, Materials: glass under Reduce Transparency.
    static let solid = Color(red: 0x2a / 255, green: 0x2f / 255, blue: 0x30 / 255)
}

extension EnvironmentValues {
    /// Which look `PanelGlass` draws: Reduce Transparency's solid one for a
    /// snapshot (the setting itself can't be set from a test).
    @Entry var panelGlassLook = PanelGlass.Look.automatic
}

extension View {
    /// The content layer's frosted panel (`PanelGlass`) behind this view.
    func panelGlass(in shape: some Shape) -> some View {
        modifier(PanelGlass(shape: AnyShape(shape)))
    }
}
