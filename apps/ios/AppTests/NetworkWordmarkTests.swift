import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// BBC One's logo is a filled block: drawn white it's a blank shape, so
    /// it keeps its own colours on a light chip (the web's `silhouette`).
    @MainActor
    struct NetworkWordmarkTests {
        /// Discover's network tile open wide drew every logo white.
        @Test func aBlockLogoKeepsItsColoursOnADiscoverTile() async throws {
            var tile = try Self.tile(named: "BBC One")
            tile.wordmark?.src = TestPictures.square.absoluteString
            #expect(try await Self.hued(tile) > 0, "the block logo lost its colours")
            tile.wordmark?.silhouette = true
            #expect(try await Self.hued(tile) == 0, "a silhouette logo wasn't drawn white")
        }

        /// The fixture's tile without its art, so its only colours are the logo's.
        private static func tile(named name: String) throws -> Discover.Tile {
            let discover = try JSONDecoder().decode(Discover.self, from: Data(DemoContract.answer("discover/signed-out").utf8))
            let tiles = discover.sections.flatMap { section -> [Discover.Tile] in
                if case let .network(network) = section.body { network.tiles } else { [] }
            }
            var tile = try #require(tiles.first { $0.name == name })
            tile.image = ""
            tile.posters = []
            return tile
        }

        private static func hued(_ tile: Discover.Tile) async throws -> Int {
            let view = HubTile(tile: tile, size: .compact, deck: .short, calmGlyph: .variantBuilding18)
                .frame(width: 176, height: 200)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(.ground))
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            // Long enough for the logo to be read and decoded from its file.
            await SnapshotWindow.frames(60)
            return try RenderedPixels.hued(in: SnapshotWindow.draw(window)).count
        }
    }
}
