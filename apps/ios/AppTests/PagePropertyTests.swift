import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Pages and cards over generated answers and every Dynamic Type size.
@MainActor
struct PagePropertyTests {
    /// 78cbed387, 850cdc0d6: the series page and its placeholder stood on a
    /// plain ground before the answer, so the zoom from a tile flashed. For
    /// any tile colour, backdrop path (quotes and all) and id, the
    /// placeholder stands on the tile's colour and art with the tile's id;
    /// a colour that isn't a 6-digit hex never reaches the page, and a
    /// placeholder kept for one id never hands out another's.
    @Test func thePlaceholderStandsOnTheOpeningTilesColourAndArt() {
        var random = SeededGenerator(seed: 0x78CB_ED38)
        let hex = Array("0123456789abcdefABCDEF")
        let backdrops = ["", "/abc.jpg", "/with \"quotes\".jpg", "/ünïcödé.png", "/back\\slash.jpg"]
        for run in 0..<300 {
            let valid = random.pick([true, true, false])
            let ground = valid
                ? "#" + String((0..<6).map { _ in random.pick(hex) })
                : random.pick(["", "#12", "red", "#12345", "#1234567", "12345g"])
            let backdrop = random.pick(backdrops)
            let id = Int.random(in: 1...999_999, using: &random)
            let series = Series.placeholder(ground: ground, backdrop: backdrop, id: id)
            let label = "run \(run): ground \(ground) backdrop \(backdrop) id \(id)"
            #expect(series.id == id, "\(label): id \(series.id)")
            if valid {
                #expect(series.art.backdropColor == ground, "\(label): stands on \(series.art.backdropColor)")
            } else {
                #expect(series.art.backdropColor != ground || ground.isEmpty, "\(label): an unreadable colour reached the page")
            }
            if valid || !backdrop.isEmpty {
                #expect(series.art.backdrop == backdrop, "\(label): art \(series.art.backdrop)")
            }
        }
    }

    /// c3986d2c8: the Binge calculator's label had no hourglass. Every kind
    /// of Today's feature the server sends draws its own glyph beside its
    /// label, one no other kind shares, whose picture is in the app.
    @Test func everyFeatureKindDrawsItsOwnGlyph() throws {
        let kinds: [Home.Feature.Kind] = [.archive, .binge, .countdown, .didYouKnow, .stills]
        var seen: [String: Home.Feature.Kind] = [:]
        for kind in kinds {
            let glyph = try #require(kind.labelGlyph, "\(kind) has no glyph")
            for bold in [false, true] {
                #expect(UIImage(named: glyph.assetName(bold: bold)) != nil, "\(kind)'s glyph \(glyph) has no picture (bold \(bold))")
            }
            let name = glyph.assetName(bold: false)
            #expect(seen[name] == nil, "\(kind) shares \(name) with \(String(describing: seen[name]))")
            seen[name] = kind
        }
    }

    /// fa4d406c3: at accessibility text sizes Your data's delete button ran
    /// out of its card. At every Dynamic Type size and every column from
    /// the narrowest iPhone's to open wide's pane, the card is no wider
    /// than its column.
    @Test func theDeleteCardFitsItsColumnAtEveryTextSize() {
        for typeSize in DynamicTypeSize.allCases {
            for width in [CGFloat(288), 311, 336, 370, 402, 423] {
                let host = UIHostingController(
                    rootView: DeleteAccountCard(isDeleting: false) {}
                        .environment(\.dynamicTypeSize, typeSize)
                )
                let size = host.sizeThatFits(in: CGSize(width: width, height: 4000))
                #expect(size.width <= width + 0.5, "\(typeSize) at \(width): the card is \(size.width) wide")
            }
        }
    }
}
