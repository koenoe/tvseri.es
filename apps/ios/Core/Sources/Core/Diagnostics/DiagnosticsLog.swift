import Foundation
import MetricKit
import OSLog

/// The app's one `MetricManager`: crash, hang and slow-launch reports go to
/// the unified log and stay on the device. No crash or analytics SDK.
public final class DiagnosticsLog: Sendable {
    private let manager = MetricManager()
    private let logger = Logger(subsystem: "es.tvseri.app", category: "diagnostics")

    public init() {}

    /// Logs reports as they arrive; runs for the life of the app.
    public func run() async {
        for await report in manager.diagnosticReports {
            log(report)
        }
    }

    private func log(_ report: DiagnosticReport) {
        let build = "\(report.environment.applicationVersion) (\(report.environment.applicationBuildVersion))"
        switch report.result {
        case let .crash(crash):
            let reason = crash.terminationReason.map(String.init(describing:)) ?? "unknown"
            logger.fault("Crash in \(build, privacy: .public): \(reason, privacy: .public)")
        case let .hang(hang):
            logger.error("Hang of \(hang.hangDuration.formatted(), privacy: .public) in \(build, privacy: .public)")
        #if os(iOS)
        case let .appLaunch(launch):
            logger.error("Slow launch of \(launch.launchDuration.formatted(), privacy: .public) in \(build, privacy: .public)")
        #endif
        default:
            return
        }
        // The full report (call stacks included), for a sysdiagnose.
        if let data = try? JSONEncoder().encode(report), let json = String(data: data, encoding: .utf8) {
            logger.debug("\(json, privacy: .private)")
        }
    }
}
