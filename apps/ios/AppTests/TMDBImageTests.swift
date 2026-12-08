import Testing
@testable import tvseries

/// The web loader's own cases (`apps/web/src/lib/tmdbImageLoader.test.ts`),
/// on the API's default sizes (`packages/utils/src/buildImageUrl.ts`).
struct TMDBImageTests {
    private static func tmdb(_ segment: String, _ path: String) -> String {
        "https://image.tmdb.org/t/p/\(segment)\(path)"
    }

    private let poster = TMDBImageTests.tmdb("w300_and_h450_bestv2", "/abc.jpg")
    private let backdrop = TMDBImageTests.tmdb("w1920_and_h1080_multi_faces", "/b.jpg")
    private let still = TMDBImageTests.tmdb("w454_and_h254_bestv2", "/s.jpg")
    private let profile = TMDBImageTests.tmdb("w600_and_h900_bestv2", "/p.jpg")
    private let face = TMDBImageTests.tmdb("w138_and_h175_face", "/f.jpg")

    @Test func picksTheSmallestPosterSizeAtLeastAsWideAsAsked() {
        #expect(TMDBImage.sized(poster, pixels: 92) == Self.tmdb("w92", "/abc.jpg"))
        #expect(TMDBImage.sized(poster, pixels: 100) == Self.tmdb("w154", "/abc.jpg"))
        #expect(TMDBImage.sized(poster, pixels: 185) == Self.tmdb("w185", "/abc.jpg"))
    }

    @Test func servesLargerPostersFromTheLargerSizesNeverOriginal() {
        #expect(TMDBImage.sized(poster, pixels: 300) == Self.tmdb("w300_and_h450_bestv2", "/abc.jpg"))
        #expect(TMDBImage.sized(poster, pixels: 342) == Self.tmdb("w342", "/abc.jpg"))
        #expect(TMDBImage.sized(poster, pixels: 484) == Self.tmdb("w500", "/abc.jpg"))
        #expect(TMDBImage.sized(poster, pixels: 780) == Self.tmdb("w780", "/abc.jpg"))
        #expect(TMDBImage.sized(poster, pixels: 3840) == Self.tmdb("w780", "/abc.jpg"))
    }

    @Test func backdropsAndStillsShareTheWideLadderCappedAtThe1920Crop() {
        #expect(TMDBImage.sized(backdrop, pixels: 382) == Self.tmdb("w500", "/b.jpg"))
        #expect(TMDBImage.sized(backdrop, pixels: 780) == Self.tmdb("w780", "/b.jpg"))
        #expect(TMDBImage.sized(backdrop, pixels: 1000) == Self.tmdb("w1280", "/b.jpg"))
        #expect(TMDBImage.sized(backdrop, pixels: 3500) == Self.tmdb("w1920_and_h1080_multi_faces", "/b.jpg"))
        #expect(TMDBImage.sized(still, pixels: 64) == Self.tmdb("w92", "/s.jpg"))
        #expect(TMDBImage.sized(still, pixels: 200) == Self.tmdb("w300", "/s.jpg"))
        #expect(TMDBImage.sized(still, pixels: 1320) == Self.tmdb("w1920_and_h1080_multi_faces", "/s.jpg"))
    }

    @Test func anyPlainWidthTakesThePlainLadder() {
        #expect(TMDBImage.sized(Self.tmdb("w500", "/t.png"), pixels: 300) == Self.tmdb("w300", "/t.png"))
        #expect(TMDBImage.sized(Self.tmdb("w500", "/t.png"), pixels: 920) == Self.tmdb("w1280", "/t.png"))
        #expect(TMDBImage.sized(Self.tmdb("w92", "/l.png"), pixels: 28) == Self.tmdb("w45", "/l.png"))
        #expect(TMDBImage.sized(Self.tmdb("w300", "/s.jpg"), pixels: 400) == Self.tmdb("w500", "/s.jpg"))
    }

    @Test func keepsTheFaceCropAtTwiceTheSizeWhenAsked() {
        #expect(TMDBImage.sized(face, pixels: 96) == face)
        #expect(TMDBImage.sized(face, pixels: 256) == Self.tmdb("w276_and_h350_face", "/f.jpg"))
    }

    @Test func profilesTakeTheirOwnLadder() {
        #expect(TMDBImage.sized(profile, pixels: 144) == Self.tmdb("w185", "/p.jpg"))
        #expect(TMDBImage.sized(profile, pixels: 256) == Self.tmdb("w300_and_h450_bestv2", "/p.jpg"))
        #expect(TMDBImage.sized(profile, pixels: 400) == Self.tmdb("h632", "/p.jpg"))
        #expect(TMDBImage.sized(profile, pixels: 1200) == Self.tmdb("w600_and_h900_bestv2", "/p.jpg"))
    }

    @Test func everyKindMovesForA400PixelAsk() {
        for url in [poster, backdrop, still, profile, Self.tmdb("w92", "/a.png")] {
            #expect(TMDBImage.sized(url, pixels: 400) != url)
        }
    }

    @Test func rasterizesTMDBSvgLogosAndMarksToPngWhileKeepingNonTMDBSvgUnchanged() {
        #expect(
            TMDBImage.sized(Self.tmdb("w500", "/yJM6yE5HDXTCokJBu2SNXEhEbd8.svg"), pixels: 960)
                == Self.tmdb("w1280", "/yJM6yE5HDXTCokJBu2SNXEhEbd8.png")
        )
        #expect(
            TMDBImage.sized(Self.tmdb("w500", "/uppercase.SVG"), pixels: 300)
                == Self.tmdb("w300", "/uppercase.png")
        )
        #expect(TMDBImage.sized("/local.svg", pixels: 300) == "/local.svg")
        #expect(TMDBImage.sized(Self.tmdb("original", "/x.svg"), pixels: 300) == Self.tmdb("original", "/x.svg"))
    }

    @Test func otherHostsAndUnknownSizesComeBackUnchanged() {
        #expect(TMDBImage.sized("/local.svg", pixels: 300) == "/local.svg")
        #expect(TMDBImage.sized("https://example.com/a.jpg", pixels: 300) == "https://example.com/a.jpg")
        #expect(TMDBImage.sized(Self.tmdb("w45_and_h45_face", "/x.jpg"), pixels: 300) == Self.tmdb("w45_and_h45_face", "/x.jpg"))
        #expect(TMDBImage.sized(Self.tmdb("original", "/x.jpg"), pixels: 300) == Self.tmdb("original", "/x.jpg"))
        #expect(TMDBImage.sized("", pixels: 300) == "")
    }
}
