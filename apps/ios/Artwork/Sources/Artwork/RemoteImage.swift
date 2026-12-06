import Kingfisher
import SwiftUI

/// A picture from a URL, filling its frame: decoded at the size it's drawn
/// (downsampled, so a 1280 px still costs a tile's memory), cached on disk
/// and in memory, faded in once. Until it arrives, and without a URL, the
/// frame shows `placeholder`.
public struct RemoteImage<Placeholder: View>: View {
    private let url: URL?
    private let contentMode: SwiftUI.ContentMode
    private let alignment: Alignment
    private let placeholder: Placeholder

    @Environment(\.displayScale) private var displayScale
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var size: CGSize = .zero

    /// - Parameter alignment: where a fitted picture sits in its frame (title
    ///   art sits bottom-leading).
    public init(_ url: URL?, contentMode: SwiftUI.ContentMode = .fill, alignment: Alignment = .center, @ViewBuilder placeholder: () -> Placeholder) {
        self.url = url
        self.contentMode = contentMode
        self.alignment = alignment
        self.placeholder = placeholder()
    }

    public var body: some View {
        Color.clear
            .overlay(alignment: alignment) {
                if let url, let bucket = DecodeSize(size) {
                    KFImage(url)
                        .setProcessor(DownsamplingImageProcessor(size: bucket.size))
                        .scaleFactor(displayScale)
                        .placeholder { placeholder }
                        .fade(duration: reduceMotion ? 0 : 0.6)
                        .resizable()
                        .aspectRatio(contentMode: contentMode)
                        // A new decode size is a new image, not a reload of this one.
                        .id(bucket)
                } else {
                    placeholder
                }
            }
            .clipped()
            .onGeometryChange(for: CGSize.self) { $0.size } action: { size = $0 }
    }
}

extension RemoteImage where Placeholder == Color {
    public init(_ url: URL?, contentMode: SwiftUI.ContentMode = .fill, alignment: Alignment = .center) {
        self.init(url, contentMode: contentMode, alignment: alignment) { Color.clear }
    }
}

/// The size a picture is decoded at: its frame rounded up to 64 pt steps,
/// so small layout changes reuse one cached decode.
struct DecodeSize: Hashable {
    let size: CGSize

    init?(_ frame: CGSize) {
        guard frame.width > 0, frame.height > 0 else { return nil }
        size = CGSize(width: Self.step(frame.width), height: Self.step(frame.height))
    }

    private static func step(_ value: CGFloat) -> CGFloat {
        (value / 64).rounded(.up) * 64
    }
}
