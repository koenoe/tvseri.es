import Core
import SwiftUI

/// One wall at its own size: the motion scales it, nothing here changes.
struct BingeWallLayer: View {
    let wall: Home.BingeWall
    let index: Int
    let zoom: BingeWallZoom
    /// Its pictures are fetched.
    let isDrawn: Bool
    let motion: BingeWallMotion
    let focus: AccessibilityFocusState<Int?>.Binding

    var body: some View {
        let isOn = motion.level == index
        ZStack(alignment: .topLeading) {
            ForEach(zoom.layouts[index].tiles, id: \.index) { tile in
                let pick = wall.picks[tile.index]
                let frame = zoom.frame(tile)
                BingeWallTile(
                    pick: pick,
                    size: frame.size,
                    isDrawn: isDrawn,
                    words: BingeWallWordsMotion(index: index, zoom: zoom, motion: motion)
                ) {
                    motion.open(pick, of: wall.key)
                }
                .accessibilityFocused(focus, equals: pick.id)
                .offset(x: frame.minX, y: frame.minY)
            }
        }
        .frame(width: zoom.size.width, height: zoom.size.height, alignment: .topLeading)
        .allowsHitTesting(isOn)
        .accessibilityHidden(!isOn)
    }
}
