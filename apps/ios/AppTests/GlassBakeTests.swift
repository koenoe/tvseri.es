import Artwork
import CoreGraphics
import Foundation
import Synchronization
import Testing
@testable import tvseries

/// The bake cache's promises: one bake per key however many panes ask at
/// once, a new size bakes again, a size seen before bakes nothing, and the
/// work runs off the main thread.
@MainActor
struct GlassBakeTests {
    @Test func aKeyBakesOnceAndOffTheMainThread() async throws {
        let log = BakeLog()
        let source = "test://\(UUID().uuidString)"
        let small = GlassBake.Key(source: source, recipe: "test", size: CGSize(width: 8, height: 8), blur: GlassBake.blur)
        let large = GlassBake.Key(source: source, recipe: "test", size: CGSize(width: 16, height: 8), blur: GlassBake.blur)
        let make: @Sendable () async -> GlassBake.Made? = {
            log.ran(onMain: Self.isMainThread())
            try? await Task.sleep(for: .milliseconds(50))
            return Self.image().map { GlassBake.Made(image: $0) }
        }

        // The bar and the pill ask at once.
        async let first = GlassBake.bake(small, make: make)
        async let second = GlassBake.bake(small, make: make)
        let both = await (first, second)
        #expect(both.0 != nil && both.0 === both.1)
        #expect(log.runs == 1)

        // Unfolded: a new size.
        _ = await GlassBake.bake(large, make: make)
        #expect(log.runs == 2)

        // Folded shut again: the first size is waiting.
        #expect(GlassBake.cached(small) != nil)
        _ = await GlassBake.bake(small, make: make)
        #expect(log.runs == 2)

        #expect(!log.everOnMain, "A bake ran on the main thread")
    }

    /// A hero baked while its glow couldn't load is drawn but never kept: once
    /// the glow is in, the next panel over the hero bakes the whole picture.
    @Test func aHeroWithoutItsGlowIsDrawnButNotKept() async throws {
        let address = "https://snapshot.invalid/\(UUID().uuidString).png"
        let art = try #require(URL(string: address))
        let png = try #require(PairShots.picturePNG)
        ArtworkCache.seed(png, as: art, slot: .hero, displayScale: PairShots.displayScale)
        let hero = PanelGlass.Backdrop(backdrop: address, color: PairShots.color, height: 520, frame: CGRect(x: 0, y: 0, width: 400, height: 520))
        let plan = HeroGlass.plan(hero, window: SnapshotWindow.closed.size, displayScale: PairShots.displayScale, blur: GlassBake.blur)

        #expect(await GlassBake.bake(plan.key, make: plan.make) != nil, "the panel is left bare")
        #expect(GlassBake.cached(plan.key) == nil, "the glass without its glow was kept")

        ArtworkCache.seed(png, as: art, slot: .ambient, displayScale: PairShots.displayScale)
        _ = await GlassBake.bake(plan.key, make: plan.make)
        #expect(GlassBake.cached(plan.key) != nil, "the whole glass wasn't kept")
    }

    private nonisolated static func isMainThread() -> Bool {
        Thread.isMainThread
    }

    private nonisolated static func image() -> CGImage? {
        GlassBake.draw(CGSize(width: 8, height: 8), scale: 1) { context in
            context.setFillColor(CGColor(gray: 0.5, alpha: 1))
            context.fill(CGRect(x: 0, y: 0, width: 8, height: 8))
        }
    }
}

/// How often a bake's work ran, and whether any run was on the main thread.
private nonisolated final class BakeLog: Sendable {
    private let state = Mutex((runs: 0, onMain: false))

    func ran(onMain: Bool) {
        state.withLock { $0 = (runs: $0.runs + 1, onMain: $0.onMain || onMain) }
    }

    var runs: Int { state.withLock { $0.runs } }
    var everOnMain: Bool { state.withLock { $0.onMain } }
}
