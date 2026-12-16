import CoreGraphics
import Testing
@testable import tvseries

/// The welcome's top row stands in from a camera the system reports, on
/// whichever side it sits, and only when the camera reaches the row: the
/// fixed 84 pt inset it replaces pushed Later off the edge on every device
/// and missed the camera when the Duo turned.
struct WelcomeCameraClearanceTests {
    static let row = CGRect(x: 0, y: 40, width: 466, height: 44)

    @Test func noCameraKeepsTheLayoutsInset() {
        let clearance = WelcomeCameraClearance(cameras: [], row: Self.row)
        #expect(clearance.insets(base: 24) == (24, 24))
    }

    @Test func aTrailingCameraMovesOnlyTheTrailingControl() {
        let camera = CGRect(x: 400, y: 30, width: 40, height: 40)
        let clearance = WelcomeCameraClearance(cameras: [camera], row: Self.row)
        #expect(clearance.trailing == Self.row.maxX - camera.minX + WelcomeCameraClearance.gap)
        #expect(clearance.leading == 0)
    }

    @Test func aLeadingCameraMovesOnlyTheLeadingControl() {
        let camera = CGRect(x: 10, y: 50, width: 30, height: 30)
        let clearance = WelcomeCameraClearance(cameras: [camera], row: Self.row)
        #expect(clearance.leading == camera.maxX - Self.row.minX + WelcomeCameraClearance.gap)
        #expect(clearance.trailing == 0)
    }

    @Test func aCameraAboveOrBelowTheRowMovesNothing() {
        let above = CGRect(x: 400, y: 0, width: 40, height: 30)
        let below = CGRect(x: 400, y: 120, width: 40, height: 30)
        let clearance = WelcomeCameraClearance(cameras: [above, below], row: Self.row)
        #expect(clearance == WelcomeCameraClearance())
    }

    /// Any camera inside the row leaves its control clear of it, and the
    /// layout's own inset is never cut.
    @Test(arguments: Array(stride(from: 0.0, through: 440.0, by: 20.0)))
    func aControlNeverOverlapsTheCamera(_ x: Double) {
        let camera = CGRect(x: x, y: 44, width: 26, height: 26)
        let clearance = WelcomeCameraClearance(cameras: [camera], row: Self.row)
        let insets = clearance.insets(base: 16)
        #expect(insets.leading >= 16 && insets.trailing >= 16)
        if camera.midX > Self.row.midX {
            #expect(Self.row.maxX - insets.trailing <= camera.minX - WelcomeCameraClearance.gap)
        } else {
            #expect(Self.row.minX + insets.leading >= camera.maxX + WelcomeCameraClearance.gap)
        }
    }
}
