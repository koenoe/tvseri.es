import CoreGraphics

/// How it works' two drawings as the web draws them (`howItWorksData.ts`):
/// across for a wide page, top to bottom otherwise, in the web's units.
/// Geometry only, each part in the answer's order; the words are the
/// server's (`HowItWorks.Layout`).
struct HowItWorksGeometry {
    struct Arrow {
        let points: [CGPoint]
        let step: Int
        /// The path only the sync job takes
        let cyan: Bool
    }

    struct Box {
        let x: CGFloat
        let y: CGFloat
        let width: CGFloat
    }

    struct Pill {
        let x: CGFloat
        let y: CGFloat
        let width: CGFloat
        /// The text's centre
        let centre: CGFloat
    }

    let zones: [CGRect]
    let arrows: [Arrow]
    let nodes: [Box]
    let pills: [Pill]
    /// The watch history on the service
    let service: Box

    /// The zones' own edges, without the web's room for their strokes: what
    /// stands around the drawing lines up with what shows.
    var bounds: CGRect { zones.reduce(CGRect.null) { $0.union($1) } }

    /// Across only where its 11-unit lines stay 10 pt or more (the web's
    /// rule); top to bottom otherwise, at most 440 wide (1.26×).
    static func isAcross(width: CGFloat) -> Bool {
        width >= across.bounds.width * 10 / 11
    }

    static let downMaxWidth: CGFloat = 440

    static let across = HowItWorksGeometry(
        zones: [
            CGRect(x: 8, y: 8, width: 152, height: 404),
            CGRect(x: 180, y: 8, width: 630, height: 404),
            CGRect(x: 830, y: 8, width: 182, height: 404),
        ],
        arrows: [
            Arrow(points: [CGPoint(x: 146, y: 190), CGPoint(x: 242, y: 190)], step: 1, cyan: false),
            Arrow(points: [CGPoint(x: 390, y: 172), CGPoint(x: 450, y: 96)], step: 2, cyan: false),
            Arrow(points: [CGPoint(x: 390, y: 208), CGPoint(x: 450, y: 208)], step: 3, cyan: false),
            Arrow(points: [CGPoint(x: 622, y: 214), CGPoint(x: 714, y: 214), CGPoint(x: 714, y: 314)], step: 4, cyan: false),
            Arrow(points: [CGPoint(x: 770, y: 314), CGPoint(x: 770, y: 74), CGPoint(x: 624, y: 74)], step: 4, cyan: true),
            Arrow(points: [CGPoint(x: 792, y: 340), CGPoint(x: 882, y: 340)], step: 5, cyan: true),
            Arrow(points: [CGPoint(x: 884, y: 368), CGPoint(x: 794, y: 368)], step: 6, cyan: false),
            Arrow(points: [CGPoint(x: 636, y: 350), CGPoint(x: 392, y: 350)], step: 6, cyan: false),
        ],
        nodes: [
            Box(x: 16, y: 156, width: 130),
            Box(x: 244, y: 156, width: 146),
            Box(x: 452, y: 40, width: 170),
            Box(x: 452, y: 172, width: 170),
            Box(x: 636, y: 316, width: 156),
            Box(x: 244, y: 316, width: 146),
        ],
        pills: [
            Pill(x: 151.3, y: 172, width: 87.4, centre: 195),
            Pill(x: 377.0, y: 124, width: 84.0, centre: 419),
            Pill(x: 390.0, y: 198, width: 58.0, centre: 419),
            Pill(x: 671, y: 250, width: 86, centre: 714),
            Pill(x: 729.2, y: 152, width: 81.6, centre: 770),
            Pill(x: 816.5, y: 330, width: 41.0, centre: 837),
            Pill(x: 809.8, y: 358, width: 58.4, centre: 839),
            Pill(x: 443.2, y: 340, width: 139.6, centre: 513),
        ],
        service: Box(x: 884, y: 280, width: 116)
    )

    static let down = HowItWorksGeometry(
        zones: [
            CGRect(x: 4, y: 4, width: 350, height: 104),
            CGRect(x: 4, y: 156, width: 350, height: 548),
            CGRect(x: 4, y: 752, width: 350, height: 166),
        ],
        arrows: [
            Arrow(points: [CGPoint(x: 179, y: 96), CGPoint(x: 179, y: 202)], step: 1, cyan: false),
            Arrow(points: [CGPoint(x: 140, y: 280), CGPoint(x: 100, y: 316)], step: 3, cyan: false),
            Arrow(points: [CGPoint(x: 220, y: 280), CGPoint(x: 262, y: 316)], step: 2, cyan: false),
            Arrow(points: [CGPoint(x: 60, y: 410), CGPoint(x: 60, y: 522), CGPoint(x: 94, y: 522)], step: 4, cyan: false),
            Arrow(points: [CGPoint(x: 264, y: 522), CGPoint(x: 300, y: 522), CGPoint(x: 300, y: 410)], step: 4, cyan: true),
            Arrow(points: [CGPoint(x: 120, y: 564), CGPoint(x: 120, y: 630)], step: 6, cyan: false),
            Arrow(points: [CGPoint(x: 240, y: 564), CGPoint(x: 240, y: 788)], step: 5, cyan: true),
        ],
        nodes: [
            Box(x: 96, y: 36, width: 166),
            Box(x: 96, y: 204, width: 166),
            Box(x: 183, y: 318, width: 157),
            Box(x: 18, y: 318, width: 157),
            Box(x: 96, y: 488, width: 166),
            Box(x: 18, y: 632, width: 157),
        ],
        pills: [
            Pill(x: 135.3, y: 114, width: 87.4, centre: 179),
            Pill(x: 91.0, y: 284, width: 58.0, centre: 120),
            Pill(x: 206.0, y: 284, width: 84.0, centre: 248),
            Pill(x: 17, y: 446, width: 86, centre: 60),
            Pill(x: 271.5, y: 458, width: 57, centre: 300),
            Pill(x: 72, y: 584, width: 96, centre: 120),
            Pill(x: 199, y: 718, width: 82, centre: 240),
        ],
        service: Box(x: 183, y: 790, width: 157)
    )
}
