import SwiftUI

/// A tile's press: the kit's 0.98 scale, no tint.
struct TileButton: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.tilePress) private var tilePress

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(.rect)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
            .onChange(of: configuration.isPressed) { _, pressed in tilePress?.changed(pressed) }
    }
}

/// A tile's press, as its button style sees it: the press the system
/// already tells apart from a scroll, with no gesture of our own that could
/// take the tile's tap, its context menu or the row's drag.
struct TilePress {
    let changed: (_ pressed: Bool) -> Void
}

extension EnvironmentValues {
    /// Told when the tile's button is pressed and lifted, by its style
    /// (`TileButton`), so its page starts loading on the press.
    @Entry var tilePress: TilePress?
}
