import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome's top row is its step's top bar, so what scrolls under
    /// Back, the dots and `Later` softens with the system's edge, as under
    /// the foot; at rest nothing sits under it, and the row keeps its line.
    /// The owner saw the last row's titles run crisp under the row open wide
    /// (16 Dec), when the bar held only an empty spacer and the row floated
    /// over it.
    ///
    /// Measured on the drawn window (which draws the system's edge: the
    /// foot's shows in `welcome-services-*`): the same content is drawn
    /// twice, at rest below the bar and scrolled up under it, and under the
    /// bar its detail (summed squared brightness steps between neighbouring
    /// pixels, which a blur and a fade both cut) must fall well short of its
    /// own crisp drawing.
    @MainActor
    struct WelcomeScrollEdgeTests {
        /// Each pose with the snapshot window's zero top inset, then held
        /// tall and on an upright iPhone with the device's (the Duo's 84 pt
        /// puts the whole row in the status bar, above an empty bar).
        // the poses where the services step overflows (held tall and on an
        // iPhone it fits, so nothing scrolls under the bar there)
        @Test(arguments: [("closed", 0), ("wide", 0)] as [(String, CGFloat)])
        func theTopRowSoftensWhatScrollsUnderItAndNothingAtRest(_ poseName: String, _ insetTop: CGFloat) async throws {
            let name = "\(poseName)-\(Int(insetTop))"
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            // Services scrolls in every pose; every step shares the bar.
            let window = try SnapshotWindow.show(
                WelcomeCover(run: WelcomeRun(at: .services, model: model), onClose: {}).environment(model),
                in: pose,
                systemInsets: insetTop > 0 ? UIEdgeInsets(top: insetTop, left: 0, bottom: 0, right: 0) : nil
            )
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let title = "Which services do you use?"
            let found = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == title } != nil }, limit: 300)
            try #require(found, "\(name): the services step never showed")
            try? await Task.sleep(for: .milliseconds(700))
            let scroll = try #require(SnapshotWindow.primaryScroll(in: window), "\(name): the services step doesn't scroll")
            await SnapshotWindow.frames(untilStill: { scroll.contentSize })
            await SnapshotWindow.settle()

            // At rest: the row on its line (a snapshot window reports no
            // camera; the safe top is the one the cover reads), the step from
            // the bar's foot 8 pt under the row's room, nothing of it under
            // the bar.
            let safeTop = window.rootViewController?.view.safeAreaInsets.top ?? 0
            let rest = -scroll.adjustedContentInset.top
            #expect(abs(scroll.contentOffset.y - rest) < 1, "\(name): the step isn't at rest (\(scroll.contentOffset.y) vs \(rest))")
            let scrollFrame = scroll.convert(scroll.bounds, to: window)
            let barFoot = scrollFrame.minY + scroll.adjustedContentInset.top
            let line = WelcomeTopChrome.top(pose: Pose(pose.size), windowSafeTop: safeTop, cameraLine: nil)
            let later = try #require(AccessibilityTree.first(in: window) { $0 == "Set up later" }, "\(name): no Set up later")
            let laterFrame = AccessibilityTree.frame(of: later, in: window)
            #expect(abs(laterFrame.minY - line) < 1, "\(name): the row moved: Set up later at \(laterFrame.minY), its line at \(line)")
            let room = max(safeTop, line + SheetClose.diameter) + Spacing.s8
            #expect(abs(barFoot - room) < 1, "\(name): the bar ends at \(barFoot), the row's room at \(room)")
            let heading = try #require(AccessibilityTree.first(in: window) { $0 == title })
            let headingFrame = AccessibilityTree.frame(of: heading, in: window)
            #expect(headingFrame.minY >= barFoot - 0.5, "\(name): at rest the heading (\(headingFrame.minY)) runs under the bar (\(barFoot))")

            // The row's controls, kept out of the measure with room for
            // their glass and shadow.
            let controls = AccessibilityTree.elements(in: window) { !$0.isEmpty }
                .map { AccessibilityTree.frame(of: $0, in: window) }
                .filter { $0.minY < barFoot && $0.maxY > 0 }
                .map { $0.insetBy(dx: -12, dy: -12) }
            let atRest = SnapshotWindow.draw(window)
            save(atRest, "welcome-top-edge-rest-\(name)")

            // Scrolled by the bar's height and a margin, what sat just below
            // the bar at rest is under it.
            let lift = (barFoot + 16).rounded()
            scroll.setContentOffset(CGPoint(x: scroll.contentOffset.x, y: rest + lift), animated: false)
            await SnapshotWindow.frames(30)
            let scrolled = SnapshotWindow.draw(window)
            save(scrolled, "welcome-top-edge-scrolled-\(name)")

            // The bar's band where the scroll reaches (it runs under the bar).
            let bandTop = max(0, scrollFrame.minY)
            let band = CGRect(x: scrollFrame.minX, y: bandTop, width: scrollFrame.width, height: barFoot - bandTop)
            let crisp = try Detail.sum(in: atRest, band: band.offsetBy(dx: 0, dy: lift), skipping: controls.map { $0.offsetBy(dx: 0, dy: lift) })
            let under = try Detail.sum(in: scrolled, band: band, skipping: controls)
            // The step's heading and body give the crisp drawing its detail;
            // without it the comparison says nothing.
            try #require(crisp > 0, "\(name): nothing below the bar to scroll under it")
            #expect(
                under < crisp * 0.6,
                "\(name): no soft edge under the top row: the scrolled step keeps \(Int(under * 100 / crisp))% of its detail there"
            )
        }

        private func save(_ image: UIImage, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(image, to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}

/// How much detail a drawing has in a band: the summed squared brightness
/// steps between neighbouring pixels, across and down, outside the rects
/// skipped. Squared, so a blur that spreads a hard step over many pixels
/// cuts it, not only a fade.
@MainActor
private enum Detail {
    static func sum(in image: UIImage, band: CGRect, skipping: [CGRect]) throws -> Double {
        let cg = try #require(image.cgImage)
        let width = cg.width, height = cg.height
        var bytes = [UInt8](repeating: 0, count: width * height * 4)
        let context = try #require(CGContext(
            data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
        let scale = image.scale
        let pixels = CGRect(x: band.minX * scale, y: band.minY * scale, width: band.width * scale, height: band.height * scale)
            .integral
            .intersection(CGRect(x: 0, y: 0, width: width - 1, height: height - 1))
        guard !pixels.isNull else { return 0 }
        let skipped = skipping.map { CGRect(x: $0.minX * scale, y: $0.minY * scale, width: $0.width * scale, height: $0.height * scale) }

        func brightness(_ x: Int, _ y: Int) -> Int {
            let index = (y * width + x) * 4
            return (Int(bytes[index]) * 2126 + Int(bytes[index + 1]) * 7152 + Int(bytes[index + 2]) * 722) / 10000
        }

        var total = 0.0
        for y in Int(pixels.minY)..<Int(pixels.maxY) {
            for x in Int(pixels.minX)..<Int(pixels.maxX) {
                let point = CGPoint(x: CGFloat(x) + 0.5, y: CGFloat(y) + 0.5)
                if skipped.contains(where: { $0.contains(point) }) { continue }
                let here = brightness(x, y)
                let across = brightness(x + 1, y) - here, down = brightness(x, y + 1) - here
                total += Double(across * across + down * down)
            }
        }
        return total
    }
}
