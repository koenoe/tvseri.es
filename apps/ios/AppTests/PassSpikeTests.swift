import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The passes' spike (spec §1, §3): one wallet inside Settings' dense
    /// glass over bright art, in every Duo pose. A pass is issued (it rises
    /// with the light across it, the wallet makes room) and a head behind
    /// is brought to the front (the stack reorders, heights follow), each
    /// at 0 dropped frames at 120 Hz from the frame after the tap's, with
    /// the tap's own main-thread work in budget.
    @MainActor
    struct PassSpikeTests {
        /// Debug on the simulator: a frame and a half at 120 Hz, as the
        /// sidebar's toggle (`collapseTapBudget`), the first tap of a cold
        /// process too (the screen prewarms, `passPrewarm`)
        static let tapBudget = Duration.milliseconds(15)

        /// The prewarm is never seen or heard: its unseen pass never
        /// reaches VoiceOver, and it runs once per appearance, never again
        /// on the re-renders an issue and a lift make.
        @Test func thePrewarmStaysUnseenAndRunsOnce() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let spike = SpikeModel(faces: [Self.netflix(.on)], front: "netflix")
            let before = PassPrewarmRuns.count
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(SpikeHost(spike: spike), in: pose)
            defer { window.isHidden = true }
            let point = CGPoint(x: window.bounds.midX, y: 200)
            await SnapshotWindow.frames(1)
            let resting = window.hitTest(point, with: nil)
            var heard = false
            var touched = false
            await SnapshotWindow.frames(until: {
                if AccessibilityTree.first(in: window, where: { $0.hasPrefix("Prime") }) != nil { heard = true }
                if window.hitTest(point, with: nil) !== resting { touched = true }
                return false
            }, limit: 40)
            #expect(!heard, "the prewarm's pass reached VoiceOver")
            #expect(!touched, "the prewarm took a touch")
            #expect(PassPrewarmRuns.count == before + 1, "prewarm runs on appearing: \(PassPrewarmRuns.count - before)")
            spike.issue(Self.prime(issuing: true))
            _ = await SnapshotWindow.settle()
            spike.front = "netflix"
            _ = await SnapshotWindow.settle()
            #expect(PassPrewarmRuns.count == before + 1, "the prewarm ran again on a re-render")
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func aPassIsIssuedAtFullFrameRate(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            // From no pass at all, as a page's first issue starts (s2 → s4)
            let spike = SpikeModel(faces: [], front: "")
            let window = try SnapshotWindow.show(SpikeHost(spike: spike), in: pose)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            // The prewarm's stages, at rest
            await SnapshotWindow.frames(20)
            Self.shoot(window, "pass-spike-before-issue-\(poseName)")

            AccessibilityTree.enable()
            for run in ["cold", "warm"] {
                if run == "warm" {
                    spike.remove("prime")
                    _ = await SnapshotWindow.settle()
                }
                let frames = FrameGaps()
                let tap = MainThreadWatch("issue")
                spike.issue(Self.prime(issuing: true))
                await SnapshotWindow.frames(2)
                let tapWork = tap.stop()
                // The rise (hero, ~390 ms) and the light (760 ms after 164)
                await SnapshotWindow.frames(130)
                let report = frames.stop()
                _ = await SnapshotWindow.settle()
                Self.shoot(window, "pass-spike-issued-\(poseName)")
                Self.record("issue \(poseName) \(run): tap \(tapWork.ms) ms; \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped after the tap's frame, longest \(report.longest.ms) ms at \(report.longestAt)")
                #expect(AccessibilityTree.first(in: window) { $0.hasPrefix("Prime Video") } != nil, "\(poseName): no Prime Video pass")
                #expect(report.droppedAfterFirst == 0, "\(poseName) \(run): \(report.droppedAfterFirst) dropped issuing (longest \(report.longest.ms) ms at \(report.longestAt))")
                #expect(tapWork <= Self.tapBudget, "\(poseName) \(run): the issue held the main thread \(tapWork.ms) ms")
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func aHeadBehindLiftsToTheFrontAtFullFrameRate(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let spike = SpikeModel(faces: [Self.netflix(.on), Self.prime(issuing: false)], front: "prime")
            let window = try SnapshotWindow.show(SpikeHost(spike: spike), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let head = try #require(await element(in: window) { $0.hasPrefix("Netflix") }, "\(poseName): no Netflix head")
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "pass-spike-stack-\(poseName)")

            var next = head
            for (run, name) in [("cold", "Netflix"), ("warm", "Prime Video")] {
                if run == "warm" {
                    next = try #require(await element(in: window) { $0.hasPrefix(name) }, "\(poseName): no \(name) head")
                    _ = await SnapshotWindow.settle()
                }
                let frames = FrameGaps()
                let tap = MainThreadWatch("lift")
                _ = next.accessibilityActivate()
                await SnapshotWindow.frames(2)
                let tapWork = tap.stop()
                await SnapshotWindow.frames(70)
                let report = frames.stop()
                _ = await SnapshotWindow.settle()
                Self.shoot(window, "pass-spike-lifted-\(run)-\(poseName)")
                Self.record("lift \(poseName) \(run): tap \(tapWork.ms) ms; \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped after the tap's frame, longest \(report.longest.ms) ms at \(report.longestAt)")
                #expect(spike.front == (run == "cold" ? "netflix" : "prime"), "\(poseName): the head didn't come to the front")
                #expect(report.droppedAfterFirst == 0, "\(poseName) \(run): \(report.droppedAfterFirst) dropped lifting (longest \(report.longest.ms) ms at \(report.longestAt))")
                #expect(tapWork <= Self.tapBudget, "\(poseName) \(run): the lift held the main thread \(tapWork.ms) ms")
            }
        }

        // MARK: Fixtures (the server's colours; lit from the spec's rule)

        static func netflix(_ state: SpikeModel.Zone) -> SpikeModel.Entry {
            SpikeModel.Entry(
                face: PassFace(
                    id: "netflix",
                    name: "Netflix",
                    logo: .url("https://image.tmdb.org/t/p/w154/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg"),
                    look: PassLook(brand: "#e50914", ground: "#241618", lit: 0.46, lit2: 0.16, pillFill: "#e50914", pillInk: "#ffffff"),
                    status: "Last sync today at 11:20 · Robin",
                    dot: .on,
                    slot: .pill("Connected")
                ),
                zone: state
            )
        }

        static func prime(issuing: Bool) -> SpikeModel.Entry {
            SpikeModel.Entry(
                face: PassFace(
                    id: "prime",
                    name: "Prime Video",
                    logo: .url("https://image.tmdb.org/t/p/w154/pvske1MyAoymrs5bguRfVqYiM9a.jpg"),
                    look: PassLook(brand: "#00a8e1", ground: "#141d22", lit: 0.39, lit2: 0.16, pillFill: "#00a8e1", pillInk: "#00141c"),
                    status: issuing ? "Connecting Prime Video…" : "Waiting for the first sync · Robin",
                    dot: .hollow
                ),
                zone: issuing ? .issuing : .scope
            )
        }

        // MARK: Helpers

        private static func shoot(_ window: UIWindow, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "\(name).png"))
        }

        private static func record(_ line: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let file = URL(filePath: folder).appending(path: "measures.txt")
            let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
            try? (old + line + "\n").write(to: file, atomically: true, encoding: .utf8)
        }

        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }
    }
}

/// The spike's state: the wallet's passes and which is in front
@MainActor @Observable
final class SpikeModel {
    nonisolated enum Zone { case issuing, scope, on }

    @MainActor struct Entry {
        let face: PassFace
        var zone: Zone
        var id: String { face.id }
    }

    var entries: [Entry]
    var front: String

    init(faces: [Entry], front: String) {
        entries = faces
        self.front = front
    }

    func remove(_ id: String) {
        entries.removeAll { $0.id == id }
        front = entries.last?.id ?? ""
    }

    func issue(_ entry: Entry) {
        withAnimation(PassMotion.hero) {
            entries.append(entry)
            front = entry.id
        }
    }
}

/// Settings' dense glass over bright art, the wallet in its column, a
/// row after it: what the passes live in
private struct SpikeHost: View {
    let spike: SpikeModel
    @Environment(\.pose) private var pose

    var body: some View {
        ZStack {
            SettingsHost.art.ignoresSafeArea()
            CardLiquidGlassFill(tint: .dense)
                .padding(Spacing.s8)
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    Text(verbatim: "Connected apps")
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                    PassWallet(
                        faces: spike.entries.map(\.face),
                        front: spike.front,
                        chevron: .right,
                        issuing: Set(spike.entries.filter { $0.zone == .issuing }.map(\.id)),
                        onFront: { id in spike.front = id }
                    ) { face in
                        zone(spike.entries.first { $0.id == face.id }?.zone ?? .on)
                    }
                    RoundedRectangle(cornerRadius: 16)
                        .fill(.white.opacity(0.05))
                        .frame(height: 56)
                        .overlay(alignment: .leading) {
                            Text(verbatim: "How it works").kitFont(.body).foregroundStyle(.white).padding(.leading, 56)
                        }
                }
                .padding(.horizontal, Spacing.s32)
                .padding(.vertical, Spacing.s24)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
            }
            .passPrewarm(WindowSuites.PassSpikeTests.prime(issuing: true).face)
        }
    }

    @ViewBuilder
    private func zone(_ zone: SpikeModel.Zone) -> some View {
        switch zone {
        case .issuing:
            PassBar().padding(.top, 1).padding(.bottom, -2)
        case .scope:
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: "How far back").kitFont(.bodySm, weight: .semibold).foregroundStyle(.white).frame(height: 32)
                Text(verbatim: "From August 15, 2026 to today.").kitFont(.meta).foregroundStyle(.white.opacity(0.85))
                Capsule().fill(.white).frame(width: 120, height: 40)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .on:
            HStack(alignment: .top, spacing: 14) {
                RoundedRectangle(cornerRadius: 10).fill(.black.opacity(0.3)).frame(width: 88, height: 132)
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(verbatim: "LAST WATCHED").kitFont(.overline).foregroundStyle(.white.opacity(0.8))
                    Text(verbatim: "The Bear").kitFont(.title3).foregroundStyle(.white)
                    Text(verbatim: "S01E03 · Episode 3").kitFont(.meta).foregroundStyle(.white.opacity(0.85))
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
