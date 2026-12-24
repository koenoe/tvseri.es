import Foundation
import Testing
import UIKit

/// The PNGs the window suites leave in `SNAPSHOT_DIR` for review, encoded
/// and written off the main thread: a pose's PNG takes the main thread
/// 100 ms and more to encode, and a full run writes about two thousand
/// (12 Dec: a sixth of the run's time). At most a few wait at once, so a
/// burst of frames can't pile up their bitmaps; past that the caller waits.
/// The run ends only once every one is written (`drainsSnapshots`).
enum SnapshotPNG {
    private static let queue = DispatchQueue(label: "es.tvseri.tests.snapshot-png", qos: .utility)
    private static let slots = DispatchSemaphore(value: 6)

    /// `SNAPSHOT_DIR`; nil in an ordinary run, which writes nothing.
    static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"].map { URL(filePath: $0, directoryHint: .isDirectory) }

    /// The window as drawn, as `<name>.png` in the folder. Without one
    /// nothing is drawn.
    @MainActor
    static func save(_ window: UIWindow, as name: String) {
        save(SnapshotWindow.draw(window), as: name)
    }

    /// The same, once the page is still.
    @MainActor
    static func save(settled window: UIWindow, as name: String) async {
        guard folder != nil else { return }
        await SnapshotWindow.settle()
        save(window, as: name)
    }

    static func save(_ image: @autoclosure () -> UIImage, as name: String) {
        guard let file = file("\(name).png") else { return }
        write(image(), to: file)
    }

    /// Text beside the pictures, under its whole name.
    static func save(_ text: @autoclosure () -> String, as name: String) {
        guard let file = file(name) else { return }
        try? Data(text().utf8).write(to: file)
    }

    /// Where `name` goes, its folder made: a name may carry its own
    /// ("search-ride/closed.csv").
    static func file(_ name: String) -> URL? {
        guard let file = folder?.appending(path: name) else { return nil }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        return file
    }

    /// Writes `image` to `url` as a PNG, in the background.
    static func write(_ image: UIImage, to url: URL) {
        slots.wait()
        queue.async {
            defer { slots.signal() }
            guard let png = image.pngData() else {
                print("SnapshotPNG: no PNG for \(url.lastPathComponent)")
                return
            }
            do {
                try png.write(to: url)
            } catch {
                print("SnapshotPNG: \(url.lastPathComponent): \(error)")
            }
        }
    }

    /// Waits for every PNG asked for so far.
    static func drain() {
        queue.sync {}
    }
}

/// Waits for the review PNGs once the suite has run.
struct DrainsSnapshots: SuiteTrait, TestScoping {
    var isRecursive: Bool { false }

    func provideScope(for test: Test, testCase: Test.Case?, performing function: @concurrent @Sendable () async throws -> Void) async throws {
        try await function()
        SnapshotPNG.drain()
    }
}

extension Trait where Self == DrainsSnapshots {
    static var drainsSnapshots: DrainsSnapshots { DrainsSnapshots() }
}
