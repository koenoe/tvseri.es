import Synchronization
import UserNotifications

/// Puts the series' poster beside a message's words. iOS hands a message
/// over before it shows it and gives this half a minute; no picture by then,
/// and the words show as they came. Unchecked: iOS's class says nothing of
/// threads, and all this one keeps is behind its lock.
final class MessagePicture: UNNotificationServiceExtension, @unchecked Sendable {
    /// iOS's handler takes its one answer on any thread
    private struct Delivery: @unchecked Sendable {
        let content: UNMutableNotificationContent
        let show: (UNNotificationContent) -> Void
    }

    /// Until it's shown: by the picture, or by the end of iOS's patience
    private let waiting = Mutex<Delivery?>(nil)

    override func didReceive(_ request: UNNotificationRequest, withContentHandler show: @escaping (UNNotificationContent) -> Void) {
        let message = request.content.userInfo["message"] as? [String: Any]
        guard let picture = (message?["picture"] as? String).flatMap(URL.init(string:)),
              let content = request.content.mutableCopy() as? UNMutableNotificationContent
        else { return show(request.content) }
        waiting.withLock { $0 = Delivery(content: content, show: show) }
        URLSession.shared.downloadTask(with: picture) { file, _, _ in
            self.finish(file.flatMap { Self.attachment($0, named: picture.lastPathComponent) })
        }.resume()
    }

    override func serviceExtensionTimeWillExpire() {
        finish(nil)
    }

    private func finish(_ picture: UNNotificationAttachment?) {
        guard let delivery = waiting.withLock({ $0.take() }) else { return }
        if let picture { delivery.content.attachments = [picture] }
        delivery.show(delivery.content)
    }

    /// Moved: the download's own file goes as its handler ends, and has no
    /// extension to tell iOS what it is
    private static func attachment(_ file: URL, named name: String) -> UNNotificationAttachment? {
        let kept = URL.temporaryDirectory.appending(path: "\(UUID().uuidString)-\(name)")
        do {
            try FileManager.default.moveItem(at: file, to: kept)
            return try UNNotificationAttachment(identifier: name, url: kept)
        } catch {
            return nil
        }
    }
}
