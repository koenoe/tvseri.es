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
                SnapshotPNG.save(image, as: "failed-view-\(pose.name)")
                // The card: #232a2b under both, two cards of the web's height.
                let card = try Pixels(image).matching { abs($0 - 0x23) <= 2 && abs($1 - 0x2a) <= 2 && abs($2 - 0x2b) <= 2 }.count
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
                SnapshotPNG.save(image, as: "failed-row-\(pose.name)")
                let pixels = try Pixels(image)
                let card = try #require(pixels.matching { abs($0 - 0x23) <= 2 && abs($1 - 0x2a) <= 2 && abs($2 - 0x2b) <= 2 }.box, "\(pose.name): no failed card drawn")
                let title = try #require(pixels.matching { $0 > 245 && $1 > 245 && $2 > 245 }.box, "\(pose.name): no title drawn")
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

                AccessibilityTree.enable()
                let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(10)
                let tryAgain = try #require(AccessibilityTree.element(labelled: "Try again", in: window), "\(look): no Try again")
                #expect(AccessibilityTree.element(labelled: "Loading…", in: window) == nil)

                #expect(tryAgain.accessibilityActivate(), "\(look): Try again didn't press")
                #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Loading…", in: window) != nil }, limit: 60), "\(look): never said Loading…: \(AccessibilityTree.first(in: window) { _ in true }?.accessibilityLabel ?? "nothing")")
                #expect(AccessibilityTree.element(labelled: "Try again", in: window) == nil, "\(look): Try again still offered while busy")
                // A second press while busy starts nothing.
                AccessibilityTree.element(labelled: "Loading…", in: window)?.accessibilityActivate()
                await SnapshotWindow.frames(5)
                #expect(hold.runs == 1, "\(look): pressed twice while busy")

                hold.finish()
                #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Try again", in: window) != nil }, limit: 60), "\(look): never came back to Try again")
                #expect(AccessibilityTree.element(labelled: "Loading…", in: window) == nil)
            }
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
