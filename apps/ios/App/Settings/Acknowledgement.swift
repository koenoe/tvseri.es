import Foundation

/// One bundled licence.
struct Acknowledgement: Identifiable, Equatable {
    let name: String
    let licence: String
    let file: String

    var id: String { file }

    static let all = [
        Acknowledgement(name: "Inter", licence: "OFL 1.1", file: "Inter-OFL"),
        Acknowledgement(name: "Plus Jakarta Sans", licence: "OFL 1.1", file: "PlusJakartaSans-OFL"),
        Acknowledgement(name: "Kingfisher", licence: "MIT", file: "Kingfisher-LICENSE"),
        Acknowledgement(name: "Pulse", licence: "MIT", file: "Pulse-LICENSE"),
        Acknowledgement(name: "Valet", licence: "Apache 2.0", file: "Valet-LICENSE"),
    ]

    var text: String {
        Bundle.main.url(forResource: file, withExtension: "txt")
            .flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? ""
    }
}
