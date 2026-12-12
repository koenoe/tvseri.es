import UIKit
import XCTest

extension XCTestCase {
    /// Search's card foot sits 8 pt above the keyboard (DESIGN.md, Search):
    /// read from the screenshot, as XCUI's keyboard frame starts at the keys,
    /// below the suggestion bar. Writes `name`.png to `SNAPSHOT_DIR` when set.
    @MainActor
    func expectSearchCardGap(in app: XCUIApplication, name: String) throws {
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
