import CoreGraphics
import Foundation
import Kingfisher
import UIKit

/// A URL paired with its target `DecodeSlot` for background memory prewarming.
public struct ArtworkWarmItem: Hashable, Sendable {
    public let url: URL
    public let slot: DecodeSlot

    public init(url: URL, slot: DecodeSlot) {
        self.url = url
        self.slot = slot
    }
}

/// Waits until pictures are downloaded into the cache, so a snapshot can be
/// taken once its art is there rather than after a guessed delay.
public enum ArtworkCache {
    /// A first visit for the demo without evicting the installed app's pictures.
    /// Keep the usual memory store so bakes, prefetches and views still share it.
    public static func useTemporaryDiskCache() throws {
        let disk = try DiskStorage.Backend<Data>(config: .init(name: UUID().uuidString, sizeLimit: 0, directory: .temporaryDirectory))
        KingfisherManager.shared.cache = ImageCache(memoryStorage: ImageCache.default.memoryStorage, diskStorage: disk)
    }

    /// Fetches `urls` (already cached ones finish at once) and returns when
    /// all are done or `timeout` has passed, whichever comes first.
    public static func load(_ urls: [URL], timeout: Duration) async {
        guard !urls.isEmpty else { return }
        ArtworkMemory.configure()
        await fetchAll(urls, timeout: timeout) { url in
            _ = try? await KingfisherManager.shared.retrieveImage(with: url)
        }
    }

    /// Runs `fetch` on every item at once and returns when all are done or
    /// `timeout` has passed, whichever comes first.
    private static func fetchAll<Item: Sendable>(
        _ items: [Item],
        timeout: Duration,
        _ fetch: @escaping @Sendable (Item) async -> Void
    ) async {
        await withTaskGroup(of: Void.self) { group in
            group.addTask {
                await withTaskGroup(of: Void.self) { downloads in
                    for item in items {
                        downloads.addTask { await fetch(item) }
                    }
                }
            }
            group.addTask {
                try? await Task.sleep(for: timeout)
            }
            await group.next()
            group.cancelAll()
        }
    }

    /// The slot's decode of `url`, as `RemoteImage` draws it: the memory
    /// cache's copy when it's there, else fetched and decoded the same way,
    /// so a bake built on it never decodes the picture a second time.
    public static func decoded(_ url: URL, slot: DecodeSlot, displayScale: CGFloat) async -> CGImage? {
        try? await KingfisherManager.shared.retrieveImage(with: url, options: slot.options(on: displayScale)).image.cgImage
    }

    /// A picture the app made from others (a frosted-glass bake), kept in
    /// the pictures' own memory cache: one budget, emptied by the same
    /// memory warning. Never on disk; a bake is cheaper than a read.
    public static func storeMade(_ image: CGImage, forKey key: String) {
        ArtworkMemory.configure()
        ImageCache.default.store(UIImage(cgImage: image), forKey: madeKey(key), toDisk: false)
    }

    /// A made picture (`storeMade`), if it's still in memory.
    public static func made(forKey key: String) -> CGImage? {
        ImageCache.default.retrieveImageInMemoryCache(forKey: madeKey(key))?.cgImage
    }

    private static func madeKey(_ key: String) -> String {
        "es.tvseri.made:\(key)"
    }

    /// The slot's decode of `url`, if it's in memory: for a bake small
    /// enough to make on the spot (`HeroVeil`).
    public static func inMemory(_ url: URL, slot: DecodeSlot) -> CGImage? {
        ImageCache.default.retrieveImageInMemoryCache(forKey: url.absoluteString, options: [.processor(slot.processor)])?.cgImage
    }

    /// Whether the slot's decode of `url` is in memory, so `RemoteImage`
    /// draws it at once without fading.
    public static func isInMemory(_ url: URL, slot: DecodeSlot) -> Bool {
        ImageCache.default.imageCachedType(forKey: url.absoluteString, processorIdentifier: slot.processor.identifier) == .memory
    }

    #if DEBUG
    /// Puts `data` in the memory cache as `url`'s decode for `slot`, through
    /// the slot's own processor, so a snapshot draws a fixed picture offline.
    public static func seed(_ data: Data, as url: URL, slot: DecodeSlot, displayScale: CGFloat) {
        let options = KingfisherParsedOptionsInfo(slot.options(on: displayScale))
        guard let image = slot.processor.process(item: .data(data), options: options) else { return }
        ImageCache.default.store(image, forKey: url.absoluteString, options: options, toDisk: false)
    }

    /// Empties the memory cache (pictures and bakes alike), as a fresh
    /// launch finds it: what was fetched before is read back from disk.
    public static func clearMemory() {
        ImageCache.default.clearMemoryCache()
    }
    #endif

    /// Downloads and decodes `items` into Kingfisher's memory and disk caches
    /// using each item's exact `DecodeSlot` processor, bounded by `timeout`.
    public static func warm(_ items: [ArtworkWarmItem], displayScale: CGFloat, timeout: Duration) async {
        guard !items.isEmpty, timeout > .zero else { return }
        var seen = Set<ArtworkWarmItem>()
        let unique = items.filter { seen.insert($0).inserted }
        await fetchAll(unique, timeout: timeout) { item in
            _ = try? await KingfisherManager.shared.retrieveImage(with: item.url, options: item.slot.options(on: displayScale))
        }
    }
}
