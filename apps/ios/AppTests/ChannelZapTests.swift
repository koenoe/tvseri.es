import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What's on flashes the web's static (`ChannelZap`) when the channel
    /// changes: scan lines over the screen just after a change, gone once
    /// it settles, none on arrival (owner, 21 Dec: "the channel switch
    /// animation like web").
    @MainActor
    struct ChannelZapTests {
        @Test func aChangeOfChannelFlashesStaticThatFades() async throws {
            let toy = try JSONDecoder().decode(Home.Toy.self, from: Data(DemoToyData.whatsOn.utf8))
            let channels = try #require(toy.whatsOn?.channels)
            try #require(channels.count > 1)
            let root = NavigationStack { ScrollView { ToyCard(toy: toy).padding(.vertical, Spacing.s24) } }
                .environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            await SnapshotWindow.settle()

            let screen = try screenFrame(in: window)
            let arrived = try lines(in: window, screen: screen)
            let down = try #require(AccessibilityTree.first(in: window) { $0 == ToyWords.channelDown })
            _ = down.accessibilityActivate()
            var seen: [Double] = []
            for _ in 0..<12 {
                await SnapshotWindow.frames(1)
                seen.append(try lines(in: window, screen: screen))
            }
            let flashed = seen.max() ?? 0
            await SnapshotWindow.frames(40)
            let settled = try lines(in: window, screen: screen)

            #expect(flashed > 3, "no static on a change of channel: \(flashed)")
            #expect(abs(settled) < 1, "static left once settled: \(settled)")
            #expect(abs(arrived) < 1, "static on arrival: \(arrived)")
        }

        /// The TV's empty middle: 300 pt of it end 16 pt above the remote's
        /// arrows, the channel's line at its top and the title at its foot
        private func screenFrame(in window: UIWindow) throws -> CGRect {
            let down = try #require(AccessibilityTree.first(in: window) { $0 == ToyWords.channelDown })
            let arrow = AccessibilityTree.frame(of: down, in: window)
            let top = (arrow.midY - 18 - 16 - 300).rounded()
            return CGRect(x: Spacing.page + 24, y: top + 52, width: 270, height: 48)
        }

        /// How strongly the area alternates every 2 pt, as the scan lines do:
        /// about 0 without static, wherever the lines start
        private func lines(in window: UIWindow, screen frame: CGRect) throws -> Double {
            let image = SnapshotWindow.draw(window)
            let cg = try #require(image.cgImage)
            let width = cg.width, height = cg.height
            var bytes = [UInt8](repeating: 0, count: width * height * 4)
            let context = try #require(CGContext(
                data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            let scale = image.scale
            func row(_ y: CGFloat) -> Double {
                let pixelY = min(height - 1, Int((y * scale).rounded(.down)))
                var sum = 0
                var count = 0
                for x in stride(from: Int(frame.minX * scale), to: min(Int(frame.maxX * scale), width), by: 3) {
                    let index = (pixelY * width + x) * 4
                    sum += (Int(bytes[index]) * 2126 + Int(bytes[index + 1]) * 7152 + Int(bytes[index + 2]) * 722) / 10000
                    count += 1
                }
                return Double(sum) / Double(max(count, 1))
            }
            var even = 0.0, odd = 0.0
            for y in stride(from: frame.minY, to: frame.maxY, by: 4) {
                even += row(y) - row(y + 2)
                odd += row(y + 1) - row(y + 3)
            }
            return (even * even + odd * odd).squareRoot() / (frame.height / 4)
        }
    }
}
