import UIKit
import XCTest

/// Search's card sits 8 pt above the keyboard (DESIGN.md, Search), with
/// Recent showing and with results showing. 9 Dec: with Recent up the card
/// floated about 140 pt above the keyboard (the owner's Duo held tall; the
/// closed simulator shows it too). XCUI's keyboard frame starts at the keys,
/// below the suggestion bar, so the gap is read from the screenshot: the
/// card's white foot, then the dim, then the keyboard. Writes PNGs to
/// `SNAPSHOT_DIR` when the runner sets it.
final class SearchKeyboardGapTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testCardSitsEightPointsAboveTheKeyboard() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))

        let field = openSearch(in: app)
        field.typeText("bear")
        let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 10), "no result for bear")
        try expectGap(in: app, name: "search-results-closed")

        // A result opened from Search is a Recent chip the next time.
        result.tap()
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10))
        app.buttons["Home"].tap()
        _ = openSearch(in: app)
        let chip = app.buttons.matching(NSPredicate(format: "label CONTAINS 'The Bear'")).firstMatch
        XCTAssertTrue(chip.waitForExistence(timeout: 5), "no Recent chip")
        try expectGap(in: app, name: "search-recent-closed")
    }

    @MainActor
    private func openSearch(in app: XCUIApplication) -> XCUIElement {
        // The tab bar's circle, not ShellView's invisible ⌘K / ⌘F buttons.
        let circle = app.buttons.matching(identifier: "Search").allElementsBoundByIndex.first { $0.frame.height >= 40 }
        XCTAssertNotNil(circle, "no Search circle in the tab bar")
        circle?.tap()
        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Search didn't open")
        return field
    }

    @MainActor
    private func expectGap(in app: XCUIApplication, name: String) throws {
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5), "no keyboard (\(name))")
        // The keyboard's own animation, which the card rides.
        sleep(1)
        // The circle, not the dim behind the card (also "Close search").
        let close = app.buttons.matching(identifier: "Close search").allElementsBoundByIndex.first { $0.frame.width < 80 }
        guard let close else { return XCTFail("no Close circle (\(name))") }
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
            try shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(name).png"))
        }
        let column = try XCTUnwrap(BrightnessColumn(shot.image, x: close.frame.midX))
        // Below the circle: the card's white foot (the bar's 10 pt padding),
        // then the dark dim, then the light keyboard.
        let cardFoot = try XCTUnwrap(column.firstRow(from: close.frame.maxY + 2) { $0 < 0.8 }, "no card foot (\(name))")
        let keyboardTop = try XCTUnwrap(column.firstRow(from: cardFoot) { $0 > 0.6 }, "no keyboard top (\(name))")
        XCTAssertEqual(keyboardTop - cardFoot, 8, accuracy: 1.5, "\(name): card foot at \(cardFoot), keyboard at \(keyboardTop)")
    }
}

/// One column of a screenshot as brightness (0 black … 1 white) per point.
private struct BrightnessColumn {
    private let values: [CGFloat]
    private let scale: CGFloat

    init?(_ image: UIImage, x: CGFloat) {
        guard let cg = image.cgImage else { return nil }
        scale = image.scale
        let height = cg.height
        var pixels = [UInt8](repeating: 0, count: height * 4)
        let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
            guard let context = CGContext(
                data: buffer.baseAddress,
                width: 1,
                height: height,
                bitsPerComponent: 8,
                bytesPerRow: 4,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
            context.draw(cg, in: CGRect(x: -x * image.scale, y: 0, width: CGFloat(cg.width), height: CGFloat(height)))
            return true
        }
        guard drawn else { return nil }
        // A bitmap context's memory starts at the image's top row.
        values = (0..<height).map { row in
            let i = row * 4
            return (CGFloat(pixels[i]) + CGFloat(pixels[i + 1]) + CGFloat(pixels[i + 2])) / (3 * 255)
        }
    }

    /// The first point at or below `y` whose brightness passes `test`.
    func firstRow(from y: CGFloat, where test: (CGFloat) -> Bool) -> CGFloat? {
        var row = Int((y * scale).rounded())
        while row < values.count {
            if test(values[row]) { return CGFloat(row) / scale }
            row += 1
        }
        return nil
    }
}
