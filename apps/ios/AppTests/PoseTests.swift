import CoreGraphics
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
}
