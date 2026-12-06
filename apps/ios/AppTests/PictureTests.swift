import Foundation
import Testing
@testable import tvseries

/// The image pipeline's pure parts: every kind asks for one file whatever
/// the pose (its slot is fixed, never a live frame), and a missing picture
/// and a failed one end on the same fallback.
@MainActor
struct PictureTests {
    private static func tmdb(_ segment: String, _ path: String) -> String {
        "https://image.tmdb.org/t/p/\(segment)\(path)"
    }

    /// The API's default sizes per kind, and the file each kind's slot asks
    /// for on the Duo's 3× screen: the same in closed, tall and wide, since
    /// nothing about the view's size goes in.
    @Test(arguments: [
        (Picture.Kind.poster, "w300_and_h450_bestv2", "w780"),
        (Picture.Kind.tile, "w1920_and_h1080_multi_faces", "w1280"),
        (Picture.Kind.still, "w454_and_h254_bestv2", "w1280"),
        (Picture.Kind.hero, "w1920_and_h1080_multi_faces", "w1920_and_h1080_multi_faces"),
        (Picture.Kind.ambient, "w1920_and_h1080_multi_faces", "w300"),
        (Picture.Kind.logo, "w500", "w1280"),
        (Picture.Kind.face, "w138_and_h175_face", "w276_and_h350_face"),
    ])
    func eachKindAsksForOneFileInEveryPose(_ kind: Picture.Kind, _ sent: String, _ asked: String) {
        let url = Self.tmdb(sent, "/a.jpg")
        #expect(Picture.address(url, kind: kind, displayScale: 3)?.absoluteString == Self.tmdb(asked, "/a.jpg"))
    }

    @Test func aMissingPictureAndAFailedOneFallBackTheSame() {
        let poster = Self.tmdb("w300_and_h450_bestv2", "/a.jpg")
        let missing = PictureSource.current(PictureSource.candidates("", kind: .poster, standIn: ""), failed: [])
        let failed = PictureSource.current(PictureSource.candidates(poster, kind: .poster, standIn: ""), failed: [poster])
        #expect(missing == nil)
        #expect(failed == nil)
        #expect(Picture.address("", kind: .poster, displayScale: 3) == nil)
    }

    @Test func aStillFallsToItsStandInThenThePlaceholder() {
        let still = Self.tmdb("w454_and_h254_bestv2", "/s.jpg")
        let backdrop = Self.tmdb("w1920_and_h1080_multi_faces", "/b.jpg")
        let candidates = PictureSource.candidates(still, kind: .still, standIn: backdrop)
        #expect(PictureSource.current(candidates, failed: []) == still)
        #expect(PictureSource.current(candidates, failed: [still]) == backdrop)
        #expect(PictureSource.current(candidates, failed: [still, backdrop]) == nil)
        #expect(PictureSource.current(PictureSource.candidates("", kind: .still, standIn: backdrop), failed: []) == backdrop)
    }

    @Test func onlyStillsTakeAStandIn() {
        let backdrop = Self.tmdb("w1920_and_h1080_multi_faces", "/b.jpg")
        #expect(PictureSource.current(PictureSource.candidates("", kind: .tile, standIn: backdrop), failed: []) == nil)
    }
}
