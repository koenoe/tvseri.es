@testable import tvseries

extension PassPrewarmRuns {
    /// The longest frame the next prewarm may hold, at rest, where nothing
    /// moves (`passPrewarm`): the process's first takes 57 to 73 ms (Debug,
    /// simulator, five cold runs, 22 Dec), what it is there to pay; any after
    /// it stays inside a frame. Read it before the prewarm starts.
    static var budget: Duration { finished == 0 ? .milliseconds(100) : .milliseconds(25) }
}
