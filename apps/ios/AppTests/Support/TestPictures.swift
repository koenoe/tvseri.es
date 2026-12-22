import UIKit
@testable import tvseries

/// Pictures of this phone's own for the contract's answers: the fixtures'
/// host isn't there, and a failed download lays its fallback out in the
/// middle of a movement. `SNAPSHOT_POSTER`, `SNAPSHOT_BACKDROP` and
/// `SNAPSHOT_LOGO`: pictures from this Mac, for shots an eye judges and
/// movements measured with real ones.
@MainActor
enum TestPictures {
    private static let poster = file("poster", CGSize(width: 500, height: 750))
    private static let backdrop = file("backdrop", CGSize(width: 1280, height: 720))
    private static let logo = file("logo", CGSize(width: 500, height: 120))

    /// The contract's answer (`DemoContract`), its pictures this phone's own
    static func answer(_ fixture: String) -> String { here(DemoContract.answer(fixture)) }

    static func here(_ json: String) -> String {
        json
            .replacing(/"backdrop": ?"https:(?:\\?\/){2}assets\.test[^"]*"/) { _ in "\"backdrop\":\"\(backdrop.absoluteString)\"" }
            .replacing(/https:(?:\\?\/){2}assets\.test[^"]*\.png/) { _ in logo.absoluteString }
            .replacing(/https:(?:\\?\/){2}assets\.test[^"]*\.jpg/) { _ in poster.absoluteString }
    }

    /// The worst picture to write on, and a logo as high as it's wide
    static let white = file("white", CGSize(width: 1280, height: 720), .white)
    static let square = file("square", CGSize(width: 400, height: 400), .systemYellow)

    private static func file(_ name: String, _ size: CGSize, _ colour: UIColor = .systemTeal) -> URL {
        if let own = ProcessInfo.processInfo.environment["SNAPSHOT_\(name.uppercased())"], !own.isEmpty { return URL(filePath: own) }
        let file = URL.temporaryDirectory.appending(path: "test-\(name).jpg")
        let image = UIGraphicsImageRenderer(size: size).image { context in
            colour.setFill()
            context.fill(CGRect(origin: .zero, size: size))
        }
        try? image.jpegData(compressionQuality: 0.8)?.write(to: file)
        return file
    }
}
