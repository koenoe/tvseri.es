#if DEBUG
import UIKit

/// `-TVSRecordFrames`: snapshots the key window every 0.4 s for 40 s into
/// Documents/frames, so a held gesture (the elastic hero, a half swipe) can
/// be looked at frame by frame. Debug builds only; devicectl screenshots
/// come back black while XCTest drives the device.
enum FrameRecorder {
    @MainActor
    static func startIfAsked() {
        guard ProcessInfo.processInfo.arguments.contains("-TVSRecordFrames") else { return }
        let folder = URL.documentsDirectory.appending(path: "frames")
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        Task { @MainActor in
            for index in 0..<100 {
                try? await Task.sleep(for: .milliseconds(400))
                guard let window = UIApplication.shared.connectedScenes
                    .compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first
                else { continue }
                let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
                    window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
                }
                try? image.jpegData(compressionQuality: 0.6)?
                    .write(to: folder.appending(path: "f\(index.formatted(.number.precision(.integerLength(3)).grouping(.never))).jpg"))
            }
        }
    }
}
#endif

#if DEBUG
/// `-TVSSlowAnimations`: Core Animation at a tenth of its speed in the key
/// window, so a UI test's screenshots catch a push mid-transition (the zoom,
/// its ground crossfade). Debug builds only.
enum SlowAnimations {
    @MainActor
    static func startIfAsked() {
        guard ProcessInfo.processInfo.arguments.contains("-TVSSlowAnimations") else { return }
        Task { @MainActor in
            // The window exists once the first scene has connected.
            for _ in 0..<50 {
                if let window = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first {
                    window.layer.speed = 0.1
                    return
                }
                try? await Task.sleep(for: .milliseconds(100))
            }
        }
    }
}
#endif
