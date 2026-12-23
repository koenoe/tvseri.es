import CoreGraphics

/// What a hero card shows behind its words (`UpNextArt.tsx`): its backdrop,
/// else its poster, else its colour; the borrowed pick's art muted.
nonisolated struct CardArt: Hashable, Sendable {
    /// The API's picture URL, '' for none.
    let picture: String
    /// The API's `#rrggbb`, shown when there's no picture.
    let color: String
    /// Dimmed 15% and desaturated to 70% (the web's borrowed pick).
    let muted: Bool
    /// Where the picture lies when it isn't filling the card.
    var scene: Scene?

    /// What to binge's opened card: its picture's frame on the card, its foot
    /// fading into its colour, and the shades over the two.
    nonisolated struct Scene: Hashable, Sendable {
        let picture: CGRect
        let shades: [TitleArtShade.Layer]
    }

    /// What's under the picture and in its shades.
    var ink: CGColor { scene == nil ? WebGlass.cardShadeCGColor : PictureInk.of(color) }

    init(backdrop: String, poster: String, color: String, muted: Bool = false) {
        picture = backdrop.isEmpty ? poster : backdrop
        self.color = color
        self.muted = muted
    }
}
