import Foundation

/// The web's TMDB loader (`apps/web/src/lib/tmdbImageLoader.ts`), ported: the
/// API sends every image kind at one fixed TMDB size
/// (`packages/utils/src/buildImageUrl.ts`), so that size names the kind, and
/// it's swapped for the smallest size on that kind's ladder that is at least
/// the asked width in pixels. Crops keep their framing; a plain width (`w500`)
/// can become any plain width. Other hosts, `original` and unknown crops come
/// back unchanged. Every ladder stops below `original`.
///
/// Pure: `Picture` asks with its slot's fixed width × the display scale, never
/// a live frame, so a pose change asks for the same file. Sized endpoints on
/// TMDB also rasterize `.svg` title treatments and network marks when requested
/// as `.png`, so Kingfisher / `UIImage` can decode them natively.
nonisolated enum TMDBImage {
    private nonisolated struct Size: Sendable {
        let segment: String
        let width: Int
    }

    private static func widths(_ values: Int...) -> [Size] {
        values.map { Size(segment: "w\($0)", width: $0) }
    }

    /// Title treatments, network and provider logos, Home's `w300` stills:
    /// any plain width keeps the image's own aspect.
    private static let plain = widths(45, 92, 154, 185, 300, 342, 500, 780, 1280)

    /// Backdrops and episode stills: both 16:9, so they share one ladder.
    private static let wide = widths(92, 185, 300, 500, 780, 1280) + [Size(segment: "w1920_and_h1080_multi_faces", width: 1920)]

    private static let ladders: [String: [Size]] = [
        // Backdrop
        "w1920_and_h1080_multi_faces": wide,
        // Poster: the API's 300 crop is TMDB's 2:3 framing and lighter than w342
        "w300_and_h450_bestv2": widths(92, 154, 185) + [Size(segment: "w300_and_h450_bestv2", width: 300)] + widths(342, 500, 780),
        // Cast and collaborator faces: the same crop at twice the size
        "w138_and_h175_face": [Size(segment: "w138_and_h175_face", width: 138), Size(segment: "w276_and_h350_face", width: 276)],
        // Profile: `h632` is about 421 px wide for a 2:3 profile
        "w600_and_h900_bestv2": widths(45, 185) + [
            Size(segment: "w300_and_h450_bestv2", width: 300),
            Size(segment: "h632", width: 421),
            Size(segment: "w600_and_h900_bestv2", width: 600),
        ],
        // Episode still
        "w454_and_h254_bestv2": wide,
    ]

    private static let prefix = "https://image.tmdb.org/t/p/"

    /// `url` at the smallest size of its kind that is at least `pixels` wide.
    static func sized(_ url: String, pixels: Int) -> String {
        guard url.hasPrefix(prefix) else { return url }
        let rest = url.dropFirst(prefix.count)
        guard let slash = rest.firstIndex(of: "/"), rest.index(after: slash) < rest.endIndex else { return url }
        let segment = String(rest[..<slash])
        let path = rest[slash...]
        guard let ladder = ladders[segment] ?? (isPlain(segment) ? plain : nil),
              let size = ladder.first(where: { $0.width >= pixels }) ?? ladder.last
        else { return url }
        let rasterPath = path.lowercased().hasSuffix(".svg")
            ? String(path.dropLast(4)) + ".png"
            : String(path)
        return prefix + size.segment + rasterPath
    }

    private static func isPlain(_ segment: String) -> Bool {
        guard segment.first == "w" else { return false }
        let digits = segment.dropFirst()
        return !digits.isEmpty && digits.allSatisfy { $0.isASCII && $0.isNumber }
    }
}
