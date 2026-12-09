import SwiftUI

/// The kit's glass circle (DESIGN.md, `GlassCircle`): the floating layer's
/// round button, interactive Liquid Glass, one rule for every circle (the
/// hero's, sheet toolbars', the toy's arrows). The place gives the diameter
/// and its icon, sized by the web glyph's drawn box where the web sets one
/// (`GlyphIcon(glyph:fitting:)`), never by a symbol's point size. Under 44
/// it keeps a 44 pt target: taking that room (`roomy`, toolbars and rows
/// that space by it) or reaching past its edge into the gaps around it,
/// as the web's `after:-inset-1`.
struct GlassCircle: ButtonStyle {
    let diameter: CGFloat
    var roomy = true

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.redactionReasons) private var redaction

    func makeBody(configuration: Configuration) -> some View {
        let reach = max(0, (44 - diameter) / 2)
        // On a placeholder answer it's a flat ghost circle (the web's
        // `ghostCircle`): no glass, no glyph.
        let ghost = redaction.contains(.placeholder)
        configuration.label
            .opacity(ghost ? 0 : isEnabled ? 1 : 0.32)
            .frame(width: diameter, height: diameter)
            .modifier(GlassCircleSurface(enabled: isEnabled, ghost: ghost))
            .padding(reach)
            .contentShape(.rect)
            .padding(roomy ? 0 : -reach)
    }
}

private struct GlassCircleSurface: ViewModifier {
    let enabled: Bool
    var ghost = false

    func body(content: Content) -> some View {
        if ghost {
            content.background { Ghost(shape: Circle()) }
        } else if enabled {
            content.glassEffect(.regular.interactive(), in: .circle)
        } else {
            content.glassEffect(.regular, in: .circle)
        }
    }
}

extension ButtonStyle where Self == GlassCircle {
    static func glassCircle(_ diameter: CGFloat, roomy: Bool = true) -> GlassCircle {
        GlassCircle(diameter: diameter, roomy: roomy)
    }
}
