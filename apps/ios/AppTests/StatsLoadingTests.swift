import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library's Your year while its answer loads and once it lands,
    /// per Duo pose. `SNAPSHOT_DIR` keeps the PNGs and the frame strips.
    @MainActor
    struct StatsLoadingTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]
        private static let year2026 = "/api/app/u/alex/stats/2026"

        enum Host: String, CaseIterable, Sendable {
            /// The Library's Your year: the year from the toolbar.
            case library
            /// A profile's Stats tab: the year pills on the page.
            case shell
        }

        private static let year2025 = "/api/app/u/alex/stats/2025"

        @MainActor
        private static func page(_ host: Host, session: ProfileSession, model: AppModel) -> AnyView {
            switch host {
            case .library:
                AnyView(
                    LibrarySplitView(navigation: LibraryNavigation(selection: .year), presenter: ProfilePresenter(session: session))
                        .environment(model)
                )
            case .shell:
                AnyView(
                    NavigationStack {
                        ProfileShellView(session: session, section: .constant(.stats))
                            .seriesNavigation()
                            .memberNavigation(path: .constant(NavigationPath()))
                    }
                    .environment(model)
                )
            }
        }

        private static func switchYear(_ session: ProfileSession, to year: Int, model: AppModel) {
            session.selectedStatsYear = year
            Task { await session.loadStats(year: year, model: model) }
        }

        @Test(arguments: Host.allCases)
        func reproduce(_ host: Host) async throws {
            for pose in Self.poses {
                let gate = DemoGate([Self.year2026])
                let gate25 = DemoGate([Self.year2025])
                let model = DemoServices.model(.signedIn, gates: [gate, gate25])
                await model.refresh()
                let session = ProfileSession(username: "alex")
                let name = "\(host.rawValue)-\(pose.name)"
                SnapshotFrames.frames = [:]
                let window = try SnapshotWindow.show(Self.page(host, session: session, model: model), in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1500))
                try Self.save(SnapshotWindow.draw(window), "\(name)-1-loading")

                await gate.open()
                var strip: [UIImage] = [SnapshotWindow.draw(window)]
                for _ in 0..<12 {
                    await SnapshotWindow.frames(3)
                    strip.append(SnapshotWindow.draw(window))
                }
                try Self.save(Self.strip(strip), "\(name)-strip")
                try await Task.sleep(for: .milliseconds(1500))
                try Self.save(SnapshotWindow.draw(window), "\(name)-2-loaded")

                Self.switchYear(session, to: 2025, model: model)
                try await Task.sleep(for: .milliseconds(800))
                try Self.save(SnapshotWindow.draw(window), "\(name)-3-switching")
                await gate25.open()
                try await Task.sleep(for: .milliseconds(1500))
                try Self.save(SnapshotWindow.draw(window), "\(name)-4-switched")
            }
        }

        /// The frames of every block while loading and once loaded, the
        /// whole page laid out (a viewport taller than the page).
        @Test(arguments: Host.allCases)
        func reproduceFrames(_ host: Host) async throws {
            for pose in Self.poses {
                let gate = DemoGate([Self.year2026])
                let model = DemoServices.model(.signedIn, gates: [gate])
                await model.refresh()
                let session = ProfileSession(username: "alex")
                SnapshotFrames.frames = [:]
                let view = Color.clear.overlay(alignment: .top) {
                    Self.page(host, session: session, model: model).frame(height: 6000, alignment: .top)
                }
                let window = try SnapshotWindow.show(view, in: pose)
                defer { window.isHidden = true }
                try await Task.sleep(for: .milliseconds(1500))
                let loading = SnapshotFrames.frames
                SnapshotFrames.frames = [:]
                await gate.open()
                try await Task.sleep(for: .milliseconds(1500))
                let loaded = SnapshotFrames.frames
                print("FRAMES \(host.rawValue) \(pose.name) loading: \(Self.dump(loading))")
                print("FRAMES \(host.rawValue) \(pose.name) loaded: \(Self.dump(loaded))")
            }
        }

        private static func dump(_ frames: [String: CGRect]) -> String {
            frames
                .sorted { $0.value.minY < $1.value.minY }
                .map { "\($0.key)=(\(Int($0.value.minX)),\(Int($0.value.minY)) \(Int($0.value.width))x\(Int($0.value.height)))" }
                .joined(separator: " ")
        }

        /// The captures side by side at a third of their size.
        private static func strip(_ images: [UIImage]) -> UIImage {
            let scale: CGFloat = 1.0 / 3
            guard let first = images.first else { return UIImage() }
            let size = CGSize(width: first.size.width * scale, height: first.size.height * scale)
            let format = UIGraphicsImageRendererFormat()
            format.scale = first.scale
            let bounds = CGSize(width: size.width * CGFloat(images.count) + CGFloat(images.count - 1) * 4, height: size.height)
            return UIGraphicsImageRenderer(size: bounds, format: format).image { context in
                UIColor.black.setFill()
                context.fill(CGRect(origin: .zero, size: bounds))
                for (index, image) in images.enumerated() {
                    image.draw(in: CGRect(origin: CGPoint(x: CGFloat(index) * (size.width + 4), y: 0), size: size))
                }
            }
        }

        private static func save(_ image: UIImage, _ name: String) throws {
            guard let folder = snapshotDir.map({ URL(filePath: $0) }), let png = image.pngData() else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try png.write(to: folder.appending(path: "\(name).png"))
        }
    }
}
