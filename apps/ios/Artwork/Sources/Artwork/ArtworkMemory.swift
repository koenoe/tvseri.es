import Foundation
import Kingfisher
import UIKit

/// The decoded pictures kept in memory: one budget for posters, stills, heroes
/// and the glass bakes, held until it's full or iOS warns about memory.
/// Kingfisher's defaults are a quarter of RAM (4 GB on a 16 GB Duo, past what
/// the app should ever hold) and a 300 s expiry, which sent a poster seen five
/// minutes ago back to disk and its fade.
public enum ArtworkMemory {
    private static let mebibyte = 1 << 20

    /// A sixteenth of the device's memory, between 256 MB and 1 GB: 1 GB on
    /// the 16 GB Duo, room for Home scrolled through and a few series pages.
    public static func budget(physicalMemory: UInt64) -> Int {
        let share = Int(clamping: physicalMemory / 16)
        return min(max(share, 256 * mebibyte), 1024 * mebibyte)
    }

    /// The memory cache's limit in bytes, as configured.
    public static var costLimit: Int {
        configure()
        return ImageCache.default.memoryStorage.config.totalCostLimit
    }

    /// Whether a picture in memory is dropped after a while, as configured.
    public static var expires: Bool {
        configure()
        if case .never = ImageCache.default.memoryStorage.config.expiration { return false }
        return true
    }

    /// Sets the shared cache up once, before anything is stored in it: every
    /// entry point of the package calls this first.
    static func configure() {
        _ = configured
    }

    /// An alternate directory must be selected before the first load.
    public static func configure(directory: URL) throws {
        let disk = try DiskStorage.Backend<Data>(config: .init(name: "default", sizeLimit: 0, directory: directory))
        KingfisherManager.shared.cache = ImageCache(memoryStorage: ImageCache.default.memoryStorage, diskStorage: disk)
        configure()
    }

    private static let configured: Void = {
        let cache = ImageCache.default
        var config = cache.memoryStorage.config
        config.totalCostLimit = budget(physicalMemory: ProcessInfo.processInfo.physicalMemory)
        config.expiration = .never
        cache.memoryStorage.config = config
    }()
}

/// A fold can replace a view just after Kingfisher emptied its cache in
/// the background. Reuse only decodes that still belong to a live view.
@MainActor
enum DisplayedArtwork {
    private static let pictures = Dictionary(uniqueKeysWithValues: DecodeSlot.allCases.map {
        ($0, NSMapTable<NSString, UIImage>.strongToWeakObjects())
    })
    private static let observers = [
        NotificationCenter.default.addObserver(of: UIApplication.self, for: .willEnterForeground) { _ in
            restore()
        },
        NotificationCenter.default.addObserver(of: UIApplication.self, for: .didReceiveMemoryWarning) { _ in
            for images in pictures.values { images.removeAllObjects() }
        }
    ]

    static func remember(_ image: UIImage, url: URL, slot: DecodeSlot) {
        _ = observers
        pictures[slot]?.setObject(image, forKey: url.cacheKey as NSString)
    }

    private static func restore() {
        let cache = KingfisherManager.shared.cache
        for (slot, images) in pictures {
            let options = KingfisherParsedOptionsInfo([.processor(slot.processor)])
            for case let key as NSString in images.keyEnumerator() {
                guard let image = images.object(forKey: key),
                      cache.retrieveImageInMemoryCache(forKey: key as String, options: options) == nil else { continue }
                cache.store(image, forKey: key as String, options: options, toDisk: false)
            }
        }
    }
}
