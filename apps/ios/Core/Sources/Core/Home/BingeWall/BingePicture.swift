import CoreGraphics

/// Which of a series' two pictures a tile or the opened card draws, and
/// where it lies (the web's `.picture`): whole across, so no face is cut in
/// half, from the top; its colour goes on where it ends.
public enum BingePicture: Hashable, Sendable {
    /// Without words: the series' title art goes over it.
    case poster
    case backdrop

    /// Narrower than this a poster shows more than a backdrop.
    public static let posterBelow = 12.0 / 11
    /// How much of the height it takes at least.
    static let least = 0.62
    /// How much of its foot fades into its colour.
    public static let fade = 0.3

    public static func drawn(in size: CGSize, hasPoster: Bool) -> BingePicture {
        hasPoster && size.width < size.height * posterBelow ? .poster : .backdrop
    }

    /// Its place on `box`, reaching past it where it stands taller, or
    /// where the least height makes it wider.
    public func frame(in box: CGRect) -> CGRect {
        let height = max(box.width / shape, box.height * Self.least)
        let width = height * shape
        return CGRect(
            x: box.midX - width / 2,
            y: box.minY + min(0, box.height - height) * crop,
            width: width,
            height: height
        )
    }

    private var shape: Double { self == .poster ? 2 / 3 : 16 / 9 }
    /// How far down it's cropped: a poster at its foot alone.
    private var crop: Double { self == .poster ? 0 : 0.3 }
}
