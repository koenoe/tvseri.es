import SwiftUI

/// The tick on a stage piece (a picked service, a watched poster, the
/// handle, tvseri.es taking the history in): one glyph in a filled circle,
/// its sizes and colours the piece's own.
struct SetupCheckBadge: View {
    let diameter: CGFloat
    let glyphSize: CGFloat
    let fill: Color
    let glyph: Color

    var body: some View {
        Circle()
            .fill(fill)
            .frame(width: diameter, height: diameter)
            .overlay {
                Image(systemName: "checkmark")
                    .font(.system(size: glyphSize, weight: .bold))
                    .foregroundStyle(glyph)
            }
    }
}
