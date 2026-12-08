import Core
import SwiftUI

/// One slide: the backdrop under the web's hero shade (spotlight), its glow
/// running on into the page, and the words at the foot: centred between the
/// page margins in portrait, a 560 column on the left open wide (the web's
/// `SLIDE_BODY`). Both the ambient glow and the ScrollView hold the full
/// `stageHeight + reach` height so UIKit can never clip the glow at `stageHeight`
/// with a hard line during or after a zoom transition.
struct SpotlightSlide: View {
    let tile: Home.Tile
    /// The slide's place in the deck: its zoom source is unique per slide.
    let index: Int
    let insets: EdgeInsets
    /// Open wide, how wide the hook may run before the dots beside it.
    let hookWidth: CGFloat?
    /// Home's live-interpolated ground colour so both slides' fades and the
    /// screen background stay one unified colour during every frame of a slide.
    let groundColor: Color
    /// Stage height (excluding the ambient reach below).
    let stageHeight: CGFloat
    /// Ambient glow reach below `stageHeight`.
    let reach: CGFloat

    @Environment(AppModel.self) private var model: AppModel?
    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(
            id: tile.id,
            source: "spotlight-\(index)",
            color: tile.color,
            backdrop: tile.backdrop,
            zoom: false
        )
        let alignment: Alignment = pose.spotlightCentred ? .bottom : .bottomLeading
        ZStack(alignment: .top) {
            HeroShade(
                kind: .spotlight,
                backdrop: tile.backdrop,
                color: tile.color,
                inkOverride: groundColor,
                includeReachInFrame: true,
                height: stageHeight
            )
            // The series hero's stretch on a pull down; the words stay put.
            .elasticHero()
            .allowsHitTesting(false)

            NavigationLink(value: route) {
                ZStack(alignment: alignment) {
                    Color.clear
                    SpotlightWords(tile: tile, hookWidth: hookWidth)
                        .frame(maxWidth: pose.spotlightWordsWidth ?? .infinity, alignment: pose.spotlightCentred ? .center : .leading)
                        .padding(.leading, Spacing.page + insets.leading)
                        .padding(.trailing, Spacing.page + insets.trailing)
                        .padding(.bottom, pose.spotlightFoot)
                }
                .frame(height: stageHeight, alignment: .top)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityElement(children: .combine)
            .accessibilityLabel(tile.title)
            .accessibilityHint(model?.homeViewer.spotlightLines[String(tile.id)] ?? tile.line)
        }
        .frame(height: stageHeight + reach, alignment: .top)
    }
}
