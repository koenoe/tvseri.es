import SwiftUI
import Testing
@testable import tvseries

/// The black plate and shadow behind a lane's poster (`posterDropShadow`)
/// wait for the picture: a loading frame's white/5 over the plate was a black
/// box with a shadow (owner, 11 Dec). Once the picture or its fallback is
/// drawn, the plate is the one it always was.
@MainActor
struct PosterPlateTests {
    /// The plate as it was drawn before it waited, for the pixel check.
    private static func platedAsBefore(_ view: some View) -> some View {
        view.background {
            RoundedRectangle(cornerRadius: 8)
                .fill(.black)
                .shadow(color: .black.opacity(0.65), radius: 10, y: 4)
        }
    }

    private static func plated(_ view: some View) -> some View {
        view.posterDropShadow(cornerRadius: 8, opacity: 0.65, radius: 10, y: 4)
    }

    /// A poster still loading (a picture not in memory shows its loading
    /// frame first) draws no plate and no shadow.
    @Test func aLoadingPosterHasNoPlate() throws {
        let loading = Picture("https://image.tmdb.org/t/p/original/not-cached-\(UUID().uuidString).jpg", .poster, radius: 8)
            .frame(width: 72, height: 108)
        let bare = try RenderedPixels.of(loading)
        #expect(RenderedPixels.largestDifference(try RenderedPixels.of(Self.plated(loading)), bare) == 0)
        // The check can fail: the old plate showed under the loading frame.
        #expect(RenderedPixels.largestDifference(try RenderedPixels.of(Self.platedAsBefore(loading)), bare) > 40)
    }

    /// Drawn, the plate is pixel for pixel the old one: under a picture (an
    /// opaque stand-in) and under a missing picture's fallback.
    @Test func aDrawnPosterKeepsItsPlate() throws {
        let drawn = Color(red: 0.8, green: 0.3, blue: 0.2)
            .clipShape(.rect(cornerRadius: 8))
            .frame(width: 72, height: 108)
        #expect(RenderedPixels.largestDifference(try RenderedPixels.of(Self.plated(drawn)), try RenderedPixels.of(Self.platedAsBefore(drawn))) == 0)

        let fallback = Picture("", .poster, radius: 8, title: "The Bear")
            .frame(width: 72, height: 108)
        #expect(RenderedPixels.largestDifference(try RenderedPixels.of(Self.plated(fallback)), try RenderedPixels.of(Self.platedAsBefore(fallback))) == 0)
    }
}
