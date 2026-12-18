/// The service's name, and Sync now where the member may
struct PassBarContent: Equatable {
    var name: String?
    var sync: PassBarSync?
}

/// Sync now, as the bar draws it
struct PassBarSync: Equatable {
    let id: String
    let label: String
    let isRunning: Bool
    let run: () -> Void

    static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.id == rhs.id && lhs.label == rhs.label && lhs.isRunning == rhs.isRunning
    }
}
