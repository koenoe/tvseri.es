import Artwork
import Foundation
import Testing
@testable import tvseries

/// The image pipeline's pure parts: each kind asks for the TMDB file its
/// slot draws in the pose (never a live frame), and a missing picture and a
/// failed one end on the same fallback.
@MainActor
struct PictureTests {
    private static func tmdb(_ segment: String, _ path: String) -> String {
        "https://image.tmdb.org/t/p/\(segment)\(path)"
    }

    /// The API's default sizes per kind, and the file each kind's slot asks
    /// for open (tall and wide) on the Duo's 3× screen.
    @Test(arguments: [
        (Picture.Kind.poster, "w300_and_h450_bestv2", "w780"),
        (Picture.Kind.tile, "w1920_and_h1080_multi_faces", "w1280"),
        (Picture.Kind.still, "w454_and_h254_bestv2", "w1280"),
        (Picture.Kind.hero, "w1920_and_h1080_multi_faces", "w1920_and_h1080_multi_faces"),
        (Picture.Kind.ambient, "w1920_and_h1080_multi_faces", "w300"),
        (Picture.Kind.logo, "w500", "w1280"),
        (Picture.Kind.face, "w138_and_h175_face", "w276_and_h350_face"),
    ])
    func eachKindAsksForOneFileOpenTallAndWide(_ kind: Picture.Kind, _ sent: String, _ asked: String) {
        let url = Self.tmdb(sent, "/a.jpg")
        for pose in [Pose.tall, .wide] {
            #expect(Picture.address(url, slot: kind.slot, pose: pose, displayScale: 3)?.absoluteString == Self.tmdb(asked, "/a.jpg"))
        }
    }

    /// Closed, a poster draws at most 140 wide (420 px), so it asks for
    /// TMDB's w500, not w780; every other kind draws as wide closed as its
    /// file allows, so it asks for the same file as open.
    @Test(arguments: [
        (Picture.Kind.poster, "w300_and_h450_bestv2", "w500"),
        (Picture.Kind.tile, "w1920_and_h1080_multi_faces", "w1280"),
        (Picture.Kind.still, "w454_and_h254_bestv2", "w1280"),
        (Picture.Kind.hero, "w1920_and_h1080_multi_faces", "w1920_and_h1080_multi_faces"),
        (Picture.Kind.ambient, "w1920_and_h1080_multi_faces", "w300"),
        (Picture.Kind.logo, "w500", "w1280"),
        (Picture.Kind.face, "w138_and_h175_face", "w276_and_h350_face"),
    ])
    func closedAPosterAsksForTheSmallerFile(_ kind: Picture.Kind, _ sent: String, _ asked: String) {
        let url = Self.tmdb(sent, "/a.jpg")
        #expect(Picture.address(url, slot: kind.slot, pose: .closed, displayScale: 3)?.absoluteString == Self.tmdb(asked, "/a.jpg"))
    }

    /// The closed file still covers the closed row's poster in pixels.
    @Test func theClosedPosterFileCoversTheClosedRow() {
        let pixels = Int((Pose.closed.posterWidth * 3).rounded(.up))
        #expect(pixels <= 500)
        #expect(Picture.drawnUpTo(.poster, pose: .closed) == Pose.closed.posterWidth)
        #expect(Picture.drawnUpTo(.poster, pose: .tall) == nil)
    }

    @Test func aMissingPictureAndAFailedOneFallBackTheSame() {
        let poster = Self.tmdb("w300_and_h450_bestv2", "/a.jpg")
        let missing = PictureSource.current(PictureSource.candidates("", kind: .poster, standIn: ""), failed: [])
        let failed = PictureSource.current(PictureSource.candidates(poster, kind: .poster, standIn: ""), failed: [poster])
        #expect(missing == nil)
        #expect(failed == nil)
        #expect(Picture.address("", slot: Picture.Kind.poster.slot, pose: .closed, displayScale: 3) == nil)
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
