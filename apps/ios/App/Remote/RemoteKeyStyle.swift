import SwiftUI

/// The web's `remote-key` at sheet size: a ground-6% key on white, a 1 pt
/// ground-7% line and a 2 pt ground-14% edge at its foot; pressed it sinks
/// 1 pt onto a 1 pt edge, ground 10% (the board's press; DESIGN.md's 0.96
/// scale is for capsules). Off it keeps only the line, no fill
/// and no edge (`.is-disabled`). The off look comes from the key's state,
/// not from `isEnabled`, so a key that only waits never looks off.
struct RemoteKeyStyle: ButtonStyle {
    var isOff = false

    @Environment(\.remoteDensity) private var density
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: density.keyRadius)
        let pressed = configuration.isPressed && !isOff
        let edge = pressed ? RemoteMetrics.keyEdge / 2 : RemoteMetrics.keyEdge
        configuration.label
            .background {
                if !isOff {
                    ZStack {
                        shape.fill(pressed ? Color.rkKeyPressed : Color.rkKey)
                        // The inset edge: the key's own outline less itself
                        // lifted by the edge, so it follows the corners cleanly.
                        shape.subtracting(shape.offset(y: -edge)).fill(Color.rkEdge)
                    }
                    .clipShape(shape)
                }
            }
            .overlay {
                shape.strokeBorder(Color.rkLine, lineWidth: 1)
            }
            .contentShape(shape)
            // Reduce Motion: the fill and edge still change; nothing moves.
            .offset(y: pressed && !reduceMotion ? 1 : 0)
            .animation(.snappy(duration: 0.15), value: pressed)
    }
}
