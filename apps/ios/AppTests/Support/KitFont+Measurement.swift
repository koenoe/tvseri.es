import SwiftUI
@testable import tvseries

extension KitFont {
    /// One line's box as a `Text` in `kitFont` lays it out on a screen of
    /// `displayScale`: the face's own line rounded up to the pixel grid, as
    /// `Text` sizes itself, plus the leading `kitFont` adds.
    func laidOutLineBox(wide: Bool, weight: Font.Weight? = nil, typeSize: DynamicTypeSize, displayScale: CGFloat) -> CGFloat {
        let face = uiFont(wide: wide, weight: weight, typeSize: typeSize, legibility: nil).lineHeight
        let scale = max(1, displayScale)
        return lineBox(wide: wide, typeSize: typeSize) - face + (face * scale).rounded(.up) / scale
    }
}
