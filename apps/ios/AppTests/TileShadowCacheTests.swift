import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// The baked tile shadows stay bounded however many widths the app lays
    /// out, a tile with no area bakes nothing, and the prewarm bakes exactly
    /// the keys a row's poster asks for.
    @MainActor
    struct TileShadowCacheTests {
        @Test func manyWidthsKeepTheCacheBounded() {
            for width in stride(from: 40.0, to: 40.0 + Double(TileShadow.capacity * 3), by: 1) {
                _ = TileShadow.image(size: TileShadow.posterSize(width: width), radius: 10, scale: 1)
            }
            #expect(TileShadow.bakedCount == TileShadow.capacity)
        }

        @Test func aTileWithNoAreaBakesNothing() {
            // Filled first, so a bake at no size would evict and still count.
            for width in stride(from: 300.0, to: 300.0 + Double(TileShadow.capacity), by: 1) {
                _ = TileShadow.image(size: TileShadow.posterSize(width: width), radius: 10, scale: 1)
            }
            let before = TileShadow.bakedCount
            _ = TileShadow.image(size: .zero, radius: 10, scale: 1)
            _ = TileShadow.image(size: CGSize(width: 0, height: 210), radius: 10, scale: 1)
            #expect(TileShadow.bakedCount == before)
            #expect(TileShadow.isBaked(size: TileShadow.posterSize(width: 300), radius: 10, scale: 1))
        }

        @Test func thePrewarmBakesEveryPosesRowPosters() async {
            let scale: CGFloat = 3
            await TileShadow.prewarm(scale: scale)
            for pose in [Pose.closed, .tall, .wide] {
                let release = ReleaseTileLayout(row: .infinity, pose: pose)
                #expect(TileShadow.isBaked(size: release.poster, radius: Spacing.s8, scale: scale))
                for width in [pose.posterWidth, pose.rankedTile * pose.rankedPosterShare] {
                    #expect(TileShadow.isBaked(size: TileShadow.posterSize(width: width), radius: pose.posterRadius, scale: scale))
                }
            }
        }
    }
}
