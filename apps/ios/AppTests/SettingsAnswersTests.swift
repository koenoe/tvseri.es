import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// What Settings and the welcome ask the server, and what they make of an
/// answer that never came.
@MainActor
struct SettingsAnswersTests {
    /// Moving on to the connect step calls off the read a step ahead: that
    /// read hasn't failed, and the step has nothing to try again
    @Test func aReadCalledOffHasNotFailed() async throws {
        let path = "/api/app/welcome/history"
        let log = RequestLog()
        let model = AppModel(services: DemoServices.services(.signedIn, log: log, hanging: [path]))
        await model.refresh()
        let data = SettingsData()
        let read = Task { await data.loadWelcomeHistory(model) }
        for _ in 0..<500 where !log.all.contains(path) { try await Task.sleep(for: .milliseconds(10)) }
        #expect(log.all.contains(path), "the read never started")
        read.cancel()
        await read.value
        #expect(!data.welcomeHistoryFailed)
    }
}
