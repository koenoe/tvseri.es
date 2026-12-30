import Kingfisher
import UIKit

/// Reads a picture back from the disk cache decoded, on Kingfisher's queue,
/// and writes it as the default serializer does. A fresh download is already
/// decoded by its slot's downsample (`kCGImageSourceShouldCacheImmediately`),
/// so the pipeline drops `.backgroundDecode`, which drew that bitmap a second
/// time; the disk read is the one path that still needs a decode, and it gets
/// it here instead of on its first draw.
struct DecodingCacheSerializer: CacheSerializer {
    let key: String

    private let written = DefaultCacheSerializer.default

    func data(with image: KFCrossPlatformImage, original: Data?) -> Data? {
        written.data(with: image, original: original)
    }

    func image(with data: Data, options: KingfisherParsedOptionsInfo) -> KFCrossPlatformImage? {
        // Two callers can miss memory together. Recheck and publish on the
        // serial disk queue, before Kingfisher hops back to the main queue.
        let cache = options.targetCache ?? KingfisherManager.shared.cache
        if let ready = cache.retrieveImageInMemoryCache(forKey: key, options: options) { return ready }
        #if DEBUG
        ArtworkReads.record(options)
        #endif
        guard let image = written.image(with: data, options: options)?.kf.decoded(scale: options.scaleFactor) else {
            return nil
        }
        cache.store(image, forKey: key, options: options, toDisk: false)
        return image
    }

    // The bytes are plain JPEG or PNG, so Kingfisher may hand them straight
    // to a processor rather than decoding them first.
    var producesDecodableImageData: Bool { true }
}

#if DEBUG
import Synchronization

/// Count actual disk deserializations, including ones that would finish
/// before a display link noticed a stall.
public enum ArtworkReads {
    private static let totals = Mutex((count: 0, main: 0, inline: 0))

    static func record(_ options: KingfisherParsedOptionsInfo) {
        totals.withLock {
            $0.count += 1
            if options.loadDiskFileSynchronously || !options.asyncCacheTypeCheck { $0.inline += 1 }
            if Thread.isMainThread { $0.main += 1 }
        }
    }

    public static func reset() { totals.withLock { $0 = (0, 0, 0) } }
    public static var inline: Int { totals.withLock { $0.inline } }
    public static var count: Int { totals.withLock { $0.count } }
    public static var onMain: Int { totals.withLock { $0.main } }

    public static func store(_ data: Data, url: URL, slot: DecodeSlot) async {
        ArtworkMemory.configure()
        await withCheckedContinuation { continuation in
            KingfisherManager.shared.cache.storeToDisk(data, forKey: url.cacheKey, processorIdentifier: slot.processor.identifier) { _ in
                continuation.resume()
            }
        }
    }
}
#endif
