import Core
import CoreGraphics
import Foundation
import Testing
@testable import tvseries

/// The Duo's poses from the window's size: the three the boards draw, and the
/// closed display on its side, which takes the landscape (wide) layout.
@MainActor
struct PoseTests {
    @Test(arguments: [
        (CGSize(width: 466, height: 678), Pose.closed),
        (CGSize(width: 669, height: 951), Pose.tall),
        (CGSize(width: 951, height: 669), Pose.wide),
        (CGSize(width: 678, height: 466), Pose.wide),
    ])
    func aWindowsSizeGivesItsPose(_ size: CGSize, _ pose: Pose) {
        #expect(Pose(size) == pose)
    }

    /// The tab bar floats at the window's foot held tall and on an upright
    /// iPhone other than the Duo (a top inset); the Duo closed and open wide
    /// keep it in the vertical bar, so the series hero still hangs from the
    /// screen's foot there.
    @Test(arguments: [
        (Pose.closed, 0.0, false),
        (.wide, 0.0, false),
        (.tall, 32.0, true),
        (.closed, 62.0, true),
    ])
    func theTabBarIsAtTheFootOnlyWhereItFloatsThere(_ pose: Pose, _ safeTop: Double, _ atFoot: Bool) {
        #expect(pose.tabBarAtFoot(windowSafeTop: safeTop) == atFoot)
    }

    /// A 16:9 row card (More {genre}) is the web's backdrop tile at the
    /// Duo's widths (`row-tiles-backdrop`): 1 + 0.25 peek closed, 2 + 0.25
    /// held tall, 2 + 0.27 open wide.
    @Test(arguments: [(Pose.closed, 337.6), (.tall, 272.4), (.wide, 390.7)])
    func aBackdropCardIsTheWebsRowTile(_ pose: Pose, _ width: Double) {
        #expect(abs(pose.backdropWidth - width) < 0.1, "\(pose): \(pose.backdropWidth)")
    }
}
