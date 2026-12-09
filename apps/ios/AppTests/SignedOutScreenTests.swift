import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct SignedOutScreenTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        @Test func signedOutScreenRendersAcrossAllPoses() async throws {
            let signIn = AppScenes.bundledFallback.signIn
            let severanceScene = try #require(signIn.scenes.first { $0.id == "severance" } ?? signIn.scenes.first)
            let remoteScene = signIn.scenes.first { $0.id != "severance" } ?? severanceScene

            for scene in [severanceScene, remoteScene] {
                for pose in SnapshotWindow.all {
                    let model = DemoServices.model(.signedOut)
                    let root = SignedOutScreen(signIn: signIn, scene: scene)
                        .environment(model)
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(300))

                    let image = SnapshotWindow.draw(window)
                    #expect(image.size == pose.size)
                    let png = try #require(image.pngData())
                    #expect(!png.isEmpty)

                    if let folderPath = Self.snapshotDir, scene.id == severanceScene.id {
                        let folder = URL(filePath: folderPath)
                        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                        try png.write(to: folder.appending(path: "signin-severance-\(pose.name).png"))
                    }
                }
            }
        }

        @Test func youRootSignedOutPreservesStateAcrossPoseChanges() async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedOut, log: log))
            let root = YouRoot(signInSceneIndex: 0)
                .environment(model)

            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            let initialCount = log.all.count

            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Task.sleep(for: .milliseconds(250))
            }

            let image = SnapshotWindow.draw(window)
            #expect(image.pngData()?.isEmpty == false)
            #expect(log.all.count == initialCount, "folding YouRoot signed out issued unexpected requests: \(log.all.dropFirst(initialCount))")
        }
    }
}
