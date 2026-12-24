import Foundation

/// Numbers beside the screenshots, for the report: a line each, in the
/// run's `measures.txt` or a file of their own.
enum Measures {
    static func record(_ line: String, file name: String = "measures") {
        guard let file = SnapshotPNG.file("\(name).txt") else { return }
        let text = Data("\(line)\n".utf8)
        guard let handle = try? FileHandle(forWritingTo: file) else {
            try? text.write(to: file)
            return
        }
        _ = try? handle.seekToEnd()
        try? handle.write(contentsOf: text)
        try? handle.close()
    }
}
