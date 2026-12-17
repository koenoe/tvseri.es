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

    let size: CGSize
    let zones: [CGRect]
    let arrows: [Arrow]
    let nodes: [Box]
    let pills: [Pill]
    /// The watch history on the service
    let service: Box

    /// Across only where its 11-unit lines stay 10 pt or more (the web's
    /// rule); top to bottom otherwise, at most 440 wide (1.23×).
    static func isAcross(width: CGFloat) -> Bool {
        width >= across.size.width * 10 / 11
    }

    static let downMaxWidth: CGFloat = 440

    static let across = HowItWorksGeometry(
        size: CGSize(width: 1020, height: 420),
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
        size: CGSize(width: 358, height: 926),
        zones: [
            CGRect(x: 4, y: 4, width: 350, height: 114),
            CGRect(x: 4, y: 150, width: 350, height: 556),
            CGRect(x: 4, y: 738, width: 350, height: 184),
        ],
        arrows: [
            Arrow(points: [CGPoint(x: 179, y: 96), CGPoint(x: 179, y: 188)], step: 1, cyan: false),
            Arrow(points: [CGPoint(x: 140, y: 266), CGPoint(x: 100, y: 302)], step: 3, cyan: false),
            Arrow(points: [CGPoint(x: 220, y: 266), CGPoint(x: 262, y: 302)], step: 2, cyan: false),
            Arrow(points: [CGPoint(x: 60, y: 404), CGPoint(x: 60, y: 508), CGPoint(x: 94, y: 508)], step: 4, cyan: false),
            Arrow(points: [CGPoint(x: 264, y: 508), CGPoint(x: 300, y: 508), CGPoint(x: 300, y: 396)], step: 4, cyan: true),
            Arrow(points: [CGPoint(x: 120, y: 550), CGPoint(x: 120, y: 616)], step: 6, cyan: false),
            Arrow(points: [CGPoint(x: 240, y: 550), CGPoint(x: 240, y: 774)], step: 5, cyan: true),
        ],
        nodes: [
            Box(x: 96, y: 36, width: 166),
            Box(x: 96, y: 190, width: 166),
            Box(x: 183, y: 304, width: 165),
            Box(x: 10, y: 304, width: 165),
            Box(x: 96, y: 474, width: 166),
            Box(x: 10, y: 618, width: 165),
        ],
        pills: [
            Pill(x: 135.3, y: 116, width: 87.4, centre: 179),
            Pill(x: 91.0, y: 270, width: 58.0, centre: 120),
            Pill(x: 206.0, y: 270, width: 84.0, centre: 248),
            Pill(x: 17, y: 432, width: 86, centre: 60),
            Pill(x: 262.1, y: 444, width: 75.8, centre: 300),
            Pill(x: 76.3, y: 570, width: 87.4, centre: 120),
            Pill(x: 196.3, y: 712, width: 87.4, centre: 240),
        ],
        service: Box(x: 183, y: 776, width: 165)
    )
}
