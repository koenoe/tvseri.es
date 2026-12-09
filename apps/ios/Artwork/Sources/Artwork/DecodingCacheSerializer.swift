import Kingfisher
import UIKit

/// Reads a picture back from the disk cache decoded, on Kingfisher's queue,
/// and writes it as the default serializer does. A fresh download is already
/// decoded by its slot's downsample (`kCGImageSourceShouldCacheImmediately`),
/// so the pipeline drops `.backgroundDecode`, which drew that bitmap a second
/// time; the disk read is the one path that still needs a decode, and it gets
/// it here instead of on its first draw.
struct DecodingCacheSerializer: CacheSerializer {
    static let shared = DecodingCacheSerializer()

    private let written = DefaultCacheSerializer.default

    func data(with image: KFCrossPlatformImage, original: Data?) -> Data? {
        written.data(with: image, original: original)
    }

    func image(with data: Data, options: KingfisherParsedOptionsInfo) -> KFCrossPlatformImage? {
        written.image(with: data, options: options)?.kf.decoded(scale: options.scaleFactor)
    }

    // The bytes are plain JPEG or PNG, so Kingfisher may hand them straight
    // to a processor rather than decoding them first.
    var producesDecodableImageData: Bool { true }
}
