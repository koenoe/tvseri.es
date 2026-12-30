import Kingfisher
import SwiftUI
import UIKit

/// A picture from a URL, filling its frame: downsampled to its slot's fixed
/// size (`DecodeSlot`), cached on disk and in memory. A newly downloaded
/// picture fades in over 0.6 s on the web's ease-out
/// (`spotlight.module.css`); one already in memory is there at once, and
/// Reduce Motion skips the fade. Until it arrives the frame shows `loading`.
/// It reports the decoded image and its pixel size (`onLoad`) and a failed load
/// (`onFailure`), so the caller can switch to its fallback.
public struct RemoteImage<Loading: View>: View {
    private let url: URL
    private let slot: DecodeSlot
    private let contentMode: SwiftUI.ContentMode
    private let alignment: Alignment
    private let fades: Bool
    private let onLoad: ((UIImage, CGSize) -> Void)?
    private let onFailure: () -> Void
    private let loading: Loading

    @Environment(\.displayScale) private var displayScale
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// - Parameters:
    ///   - alignment: where a fitted picture sits in its frame (title art
    ///     sits bottom-leading).
    ///   - fades: false where `loading` already shows this picture (at
    ///     another size), so it gives way at once.
    public init(
        _ url: URL,
        slot: DecodeSlot,
        contentMode: SwiftUI.ContentMode = .fill,
        alignment: Alignment = .center,
        fades: Bool = true,
        onLoad: ((UIImage, CGSize) -> Void)? = nil,
        onFailure: @escaping () -> Void,
        @ViewBuilder loading: () -> Loading
    ) {
        self.url = url
        self.slot = slot
        self.contentMode = contentMode
        self.alignment = alignment
        self.fades = fades
        self.onLoad = onLoad
        self.onFailure = onFailure
        self.loading = loading()
        ArtworkMemory.configure()
    }

    public var body: some View {
        let placeholder = self.loading
        Color.clear
            .overlay(alignment: alignment) {
                // `DecodeSlot.options(for:on:)`, as setters: `KFImage` takes no list.
                KFImage(url)
                    .setProcessor(slot.processor)
                    .scaleFactor(slot.scale(on: displayScale))
                    .serialize(by: DecodingCacheSerializer(key: url.cacheKey))
                    // KFImage defaults to inline disk I/O. Keep only the
                    // memory lookup synchronous, including on a cache miss.
                    .asyncCacheTypeCheck()
                    .loadDiskFileSynchronously(false)
                    // Memory hits draw on frame 1 without fading; only fresh
                    // loads fade in over 600 ms.
                    .loadTransition(fades && !reduceMotion ? .opacity : AnyTransition.identity, animation: fades && !reduceMotion ? Animation.pictureFade : nil)
                    .placeholder { placeholder }
                    .onSuccess { result in
                        let image = result.image
                        DisplayedArtwork.remember(image, url: url, slot: slot)
                        onLoad?(image, CGSize(width: image.size.width * image.scale, height: image.size.height * image.scale))
                    }
                    .onFailure { error in
                        // A load replaced or cancelled isn't a failed picture.
                        guard !error.isTaskCancelled, !error.isNotCurrentTask else { return }
                        onFailure()
                    }
                    .resizable()
                    .aspectRatio(contentMode: contentMode)
            }
            .clipped()
    }
}

extension Animation {
    /// A picture's fade in, shared by the baked glass and the hero's veil:
    /// the web's `--ease-out`, cubic-bezier(0.23, 1, 0.32, 1), over 600 ms.
    public static var pictureFade: Animation {
        .timingCurve(0.23, 1, 0.32, 1, duration: 0.6)
    }
}
