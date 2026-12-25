import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The owner's Duo held tall, 25 Dec: Next up beside one tile, another
    /// alone under them, the fourth place empty.
    @MainActor
    struct EpisodeWallRowsTests {
        /// Next up and so many more to watch, as the server folds them.
        private static func season(open count: Int, focus: Bool = true) throws -> Season {
            var season = try JSONDecoder().decode(Season.self, from: Data(TestPictures.answer("season/signed-out").utf8))
            let nextUp = try JSONDecoder().decode(Season.self, from: Data(TestPictures.answer("season/next-up").utf8))
            season.focus = focus ? nextUp.focus : nil
            season.watched = nil
            season.open = Array(season.open.suffix(count))
            season.fold = count > 3 ? season.fold : nil
            return season
        }

        private static func show(_ season: Season, in pose: SnapshotWindow.Pose) async throws -> [CGRect] {
            let root = EpisodeWallProbe(season: season).environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(20)
            SnapshotPNG.save(window, as: "wall-\(pose.name)-\(season.focus == nil ? 0 : 1)-\(season.open.count)")
            return SnapshotFrames.frames.filter { $0.key.hasPrefix("reading-") }.map(\.value)
        }

        /// Every row two tiles of one width and height, or one across it.
        @Test(arguments: [SnapshotWindow.tall, SnapshotWindow.wide], Array(0...9))
        func noTileStandsBesideAHole(_ pose: SnapshotWindow.Pose, _ open: Int) async throws {
            let tiles = try await Self.show(Self.season(open: open), in: pose)
            let rows = Dictionary(grouping: tiles) { $0.minY.rounded() }
            for (y, row) in rows {
                let isWhole = row.count == 2
                    ? abs(row[0].width - row[1].width) <= (pose.name == "wide" ? 120 : 1) && abs(row[0].height - row[1].height) <= 1
                    : (row.first?.width ?? 0) > pose.size.width * 0.6
                #expect(isWhole, "\(open) after Focus, the row at \(y): \(row)")
            }
        }

        @Test func foldedAndHeldTallItsFourTilesTwoByTwo() async throws {
            #expect(try await Self.show(Self.season(open: 6), in: SnapshotWindow.tall).count == 4)
            #expect(try await Self.show(Self.season(open: 9, focus: false), in: SnapshotWindow.tall).count == 4)
        }
    }
}

/// The wall as the series page holds it: its rows report where they stand.
private struct EpisodeWallProbe: View {
    let season: Season
    @Namespace private var episodes

    var body: some View {
        ScrollView {
            EpisodeWall(season: season, standIn: "", episodes: episodes, onEpisode: { _ in })
                .padding(.horizontal, Spacing.page)
        }
        .coordinateSpace(.named(ReadingPlace.space))
        .environment(\.readingPlace, ReadingPlace())
    }
}
