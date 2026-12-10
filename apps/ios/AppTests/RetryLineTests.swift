import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The one failed state (owner, 9 Dec: "very bare, unlike web"): the
    /// web's failed block (`BlockError.tsx` `FailedBlock`, `FailedCard`): a
    /// warning, "{part} didn’t load.", "The rest of the page is fine." and
    /// Try again with its refresh glyph, centred on the #232a2b card with its
    /// white/8 rim, in every pose. `SNAPSHOT_DIR` keeps the PNGs.
    @MainActor
    struct RetryLineTests {
        @Test func theFailedStateIsTheWebsFailedCardInEveryPose() async throws {
            for pose in SnapshotWindow.all {
                let view = VStack(alignment: .leading, spacing: Spacing.s24) {
                    RetryLine(message: "Library didn’t load.") {}
                    RetryLine(message: "Up next didn’t load.") {}
                }
                .padding(Spacing.page)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))

                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(20)
                let image = SnapshotWindow.draw(window)
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    try image.pngData()?.write(to: URL(filePath: folder).appending(path: "failed-view-\(pose.name).png"))
                }
                // The card: #232a2b under both, two cards of the web's height.
                let card = try Self.pixels(in: image) { abs($0 - 0x23) <= 2 && abs($1 - 0x2a) <= 2 && abs($2 - 0x2b) <= 2 }
                let scale = image.scale * image.scale
                #expect(CGFloat(card) / scale > (pose.size.width - 2 * Spacing.page - 40) * 200, "\(pose.name): no failed card drawn (\(card) px)")
            }
        }

        /// A row's card (`ROW_FAILED`): left aligned, in a line that hugs it
        /// where the room is 560 or more (tall, wide), stacked across the room
        /// where it isn't (closed).
        @Test func aRowsFailedCardLiesInALineFrom560AndStacksBelow() async throws {
            for pose in SnapshotWindow.all {
                let view = RetryLine(message: "Up next didn’t load.", look: .row) {}
                    .padding(Spacing.page)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .background(Color(.ground))

                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(20)
                let image = SnapshotWindow.draw(window)
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    try image.pngData()?.write(to: URL(filePath: folder).appending(path: "failed-row-\(pose.name).png"))
                }
                let card = try #require(try Self.bounds(in: image) { abs($0 - 0x23) <= 2 && abs($1 - 0x2a) <= 2 && abs($2 - 0x2b) <= 2 }, "\(pose.name): no failed card drawn")
                let title = try #require(try Self.bounds(in: image) { $0 > 245 && $1 > 245 && $2 > 245 }, "\(pose.name): no title drawn")
                // the window less its trailing bar and the page margins
                let room = pose.size.width - pose.bar - 2 * Spacing.page
                let titleInset = title.minX - card.minX
                if room >= RetryLine.lineRoom {
                    #expect(card.width < room - 40, "\(pose.name): the line hugs its content (\(card.width) of \(room))")
                    #expect(card.height < 110, "\(pose.name): one line (\(card.height) pt)")
                    // padding 24, the 48 mark, 24 to the text
                    #expect(abs(titleInset - 96) <= 4, "\(pose.name): the text follows the mark (\(titleInset) pt in)")
                } else {
                    #expect(abs(card.width - room) <= 2, "\(pose.name): the stack spans the room (\(card.width) of \(room))")
                    #expect(card.height > 120, "\(pose.name): stacked (\(card.height) pt)")
                    #expect(titleInset <= 20, "\(pose.name): left aligned, no mark (\(titleInset) pt in)")
                }
            }
        }

        /// Try again given an async retry is busy while it runs, in every
        /// look (the web's `TryAgain`): "Loading…" in its place, deaf to
        /// another press, until the retry returns; then Try again again.
        @Test func tryAgainSaysLoadingWhileItsRetryRuns() async throws {
            for look in [RetryLine.Look.block, .row, .line] {
                let hold = RetryHold()
                let view = RetryLine(message: "Library didn’t load.", look: look) {
                    await hold.run()
                }
                .frame(height: look == .line ? 44 : nil)
                .padding(Spacing.page)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background(Color(.ground))

                let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(10)
                let tryAgain = try #require(Self.element(labelled: "Try again", in: window), "\(look): no Try again")
                #expect(Self.element(labelled: "Loading…", in: window) == nil)

                #expect(tryAgain.accessibilityActivate(), "\(look): Try again didn't press")
                #expect(await SnapshotWindow.frames(until: { Self.element(labelled: "Loading…", in: window) != nil }, limit: 60), "\(look): never said Loading…")
                #expect(Self.element(labelled: "Try again", in: window) == nil, "\(look): Try again still offered while busy")
                // A second press while busy starts nothing.
                Self.element(labelled: "Loading…", in: window)?.accessibilityActivate()
                await SnapshotWindow.frames(5)
                #expect(hold.runs == 1, "\(look): pressed twice while busy")

                hold.finish()
                #expect(await SnapshotWindow.frames(until: { Self.element(labelled: "Try again", in: window) != nil }, limit: 60), "\(look): never came back to Try again")
                #expect(Self.element(labelled: "Loading…", in: window) == nil)
            }
        }

        /// The first accessibility element with this label in the window.
        private static func element(labelled label: String, in window: UIWindow) -> NSObject? {
            var stack: [NSObject] = [window]
            while let next = stack.popLast() {
                if next !== window, next.isAccessibilityElement, next.accessibilityLabel == label { return next }
                if let view = next as? UIView { stack.append(contentsOf: view.subviews) }
                if let elements = next.accessibilityElements as? [NSObject] {
                    stack.append(contentsOf: elements)
                } else {
                    let count = next.accessibilityElementCount()
                    if count != NSNotFound, count > 0 {
                        stack.append(contentsOf: (0..<count).compactMap { next.accessibilityElement(at: $0) as? NSObject })
                    }
                }
            }
            return nil
        }

        /// The box (in points) holding every pixel that matches.
        private static func bounds(in image: UIImage, where match: (Int, Int, Int) -> Bool) throws -> CGRect? {
            let cg = try #require(image.cgImage)
            let width = cg.width, height = cg.height
            var bytes = [UInt8](repeating: 0, count: width * height * 4)
            let context = try #require(CGContext(
                data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var minX = width, minY = height, maxX = -1, maxY = -1
            for y in 0..<height {
                for x in 0..<width {
                    let index = (y * width + x) * 4
                    guard match(Int(bytes[index]), Int(bytes[index + 1]), Int(bytes[index + 2])) else { continue }
                    minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
                }
            }
            guard maxX >= 0 else { return nil }
            let scale = image.scale
            return CGRect(x: CGFloat(minX) / scale, y: CGFloat(minY) / scale, width: CGFloat(maxX - minX + 1) / scale, height: CGFloat(maxY - minY + 1) / scale)
        }

        private static func pixels(in image: UIImage, where match: (Int, Int, Int) -> Bool) throws -> Int {
            let cg = try #require(image.cgImage)
            let width = cg.width, height = cg.height
            var bytes = [UInt8](repeating: 0, count: width * height * 4)
            let context = try #require(CGContext(
                data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var count = 0
            for index in stride(from: 0, to: bytes.count, by: 4) where match(Int(bytes[index]), Int(bytes[index + 1]), Int(bytes[index + 2])) {
                count += 1
            }
            return count
        }
    }
}

/// A retry held open until the test lets it finish.
@MainActor
private final class RetryHold {
    private(set) var runs = 0
    private var waiting: CheckedContinuation<Void, Never>?

    func run() async {
        runs += 1
        await withCheckedContinuation { waiting = $0 }
    }

    func finish() {
        waiting?.resume()
        waiting = nil
    }
}
