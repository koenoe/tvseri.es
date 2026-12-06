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
