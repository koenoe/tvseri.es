import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// One line of a type style is as tall as the web's CSS line box (DESIGN.md,
/// Type): the leading sits half above and half below the glyphs, so a text
/// stacked on a board's grid lands where the board puts it.
@MainActor
struct KitTextTests {
    @Test(arguments: [
        (KitFont.body, CGFloat(28)),
        (.synopsis, 22),
        (.bodySm, 24),
        (.tileTitle, 20),
        (.meta, 20),
        (.caption, 20),
        (.title2, 28),
        (.display, 48),
    ])
    func oneLineIsTheWebsLineBox(_ style: KitFont, _ height: CGFloat) {
        let host = UIHostingController(rootView: Text(verbatim: "Line").kitFont(style).fixedSize())
        let size = host.sizeThatFits(in: CGSize(width: 1000, height: 1000))
        #expect(abs(size.height - height) < 0.5, "\(style) is \(size.height) tall, the board's line is \(height)")
    }

    @Test func twoLinesAddOneLineHeight() {
        let host = UIHostingController(rootView: Text(verbatim: "One\nTwo").kitFont(.body).fixedSize())
        let size = host.sizeThatFits(in: CGSize(width: 1000, height: 1000))
        #expect(abs(size.height - 56) < 0.5, "two lines of body are \(size.height) tall, not 56")
    }
}
