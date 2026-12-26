import Foundation
import Testing
import UIKit
import UserNotifications

/// The picture beside a message's words. A message sent to the simulator
/// (`simctl push`) came without its extension having run (26 Dec), so the
/// extension's class is compiled into the tests too and called as iOS calls
/// it.
struct MessagePictureTests {
    @Test func aMessageShowsWithItsPicture() async throws {
        let shown = await show(Self.request(picture: try Self.picture()))

        #expect(shown.title == "The Boys")
        #expect(shown.pictures == ["public.jpeg"])
    }

    @Test(arguments: [nil, "file:///nowhere/poster.jpg"])
    func withoutAPictureTheWordsShowAsTheyCame(_ picture: String?) async {
        let shown = await show(Self.request(picture: picture))

        #expect(shown.title == "The Boys")
        #expect(shown.pictures.isEmpty)
    }

    /// iOS's patience ends while the picture is on its way: the words show,
    /// once.
    @Test func aSlowPictureIsNotWaitedFor() async throws {
        let extensionPoint = MessagePicture()
        try await confirmation { shows in
            extensionPoint.didReceive(Self.request(picture: try Self.picture())) { _ in shows() }
            extensionPoint.serviceExtensionTimeWillExpire()
            try await Task.sleep(for: .milliseconds(300))
        }
    }

    private func show(_ request: UNNotificationRequest) async -> (title: String, pictures: [String]) {
        let extensionPoint = MessagePicture()
        return await withCheckedContinuation { shown in
            extensionPoint.didReceive(request) { shown.resume(returning: ($0.title, $0.attachments.map(\.type))) }
        }
    }

    private static func request(picture: String?) -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = "The Boys"
        content.userInfo = ["message": ["kind": "episodes", "picture": picture as Any?].compactMapValues(\.self)]
        return UNNotificationRequest(identifier: "episode", content: content, trigger: nil)
    }

    private static func picture() throws -> String {
        let file = URL.temporaryDirectory.appending(path: "\(UUID().uuidString).jpg")
        let image = UIGraphicsImageRenderer(size: CGSize(width: 30, height: 45)).image { $0.fill(CGRect(x: 0, y: 0, width: 30, height: 45)) }
        try #require(image.jpegData(compressionQuality: 0.8)).write(to: file)
        return file.absoluteString
    }
}
