import Artwork
import SwiftUI

/// Draws a glass bake (`GlassBake`) stretched to its frame. A bake already
/// in the cache draws on the first frame, so scrolling or zooming back never
/// shows the pane bare. While a new size bakes (a fold, a rotation) the last
/// bake stays, stretched, with the view's identity untouched. A first bake
/// follows its picture (`RemoteImage`): it fades in when the picture is
/// fading in too, and appears at once when the picture was already there.
struct BakedGlassImage: View {
    let key: GlassBake.Key
    /// The picture under the bake is still loading, so it fades in.
    var fades = true
    let make: @Sendable () async -> GlassBake.Made?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var last: CGImage?

    var body: some View {
        let image = GlassBake.cached(key) ?? last
        Color.clear
            .overlay {
                if let image {
                    Image(decorative: image, scale: key.blur.scale)
                        .resizable()
                }
            }
            .task(id: key) { await load() }
    }

    private func load() async {
        if let hit = GlassBake.cached(key) {
            if last !== hit { last = hit }
            return
        }
        let resizing = last != nil
        if resizing {
            // A fold can pass through sizes on its way; bake the one it settles on.
            try? await Task.sleep(for: .milliseconds(80))
            guard !Task.isCancelled else { return }
        }
        guard let baked = await GlassBake.bake(key, make: make), !Task.isCancelled else { return }
        withAnimation(resizing || reduceMotion || !fades ? nil : Animation.pictureFade) { last = baked }
    }
}
