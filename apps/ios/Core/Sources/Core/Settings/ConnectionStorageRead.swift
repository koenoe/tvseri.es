import Foundation

/// A page of the service's site, whose own code runs in it.
@MainActor
public protocol ConnectionPageReading: AnyObject {
    /// Runs `script` in the page as its own code, handing it `arguments`,
    /// and gives what it returned (a string here); throws when it can't run
    /// there (the page left the site).
    func call(_ script: String, arguments: [String: Any]) async throws -> Any?
}

/// Reading a sign-in a service keeps in its site's storage (Disney+).
@MainActor
public enum ConnectionStorageRead {
    public enum Failure: Error, Sendable {
        /// The script ran and gave nothing to read
        case nothingToRead
    }

    /// Reads the sign-in where the page is, by the script the server sent
    /// with the code and with what it takes: only what the script answers
    /// leaves the page (an access token, or why there is none).
    public static func read(
        _ storage: ConnectionLinkCode.Storage,
        in page: any ConnectionPageReading
    ) async throws -> StorageRead {
        let answer = try await page.call(storage.read.script, arguments: storage.read.arguments.mapValues(\.value))
        guard let json = answer as? String else { throw Failure.nothingToRead }
        return try StorageRead(json: json)
    }
}
