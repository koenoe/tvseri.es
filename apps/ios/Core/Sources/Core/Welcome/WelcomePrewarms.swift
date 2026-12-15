/// Which welcome prewarms (`WelcomeSession.prewarm`) have run for the
/// signed-in session: Finish setting up and the profile's empty states
/// appear on every return to Home and the profile, and each appearance
/// warmed three or four answers again. Each part warms once per session
/// and account; a sign-out (a new screen-loader session) or another
/// account starts over.
struct WelcomePrewarms {
    /// What a prewarm warms: the words, services and Watching's first page,
    /// and, for a Finish setting up that leads into Watched, its first tab.
    enum Part: Hashable {
        case base
        case watched
    }

    private var owner: Owner?
    private var done: Set<Part> = []

    private struct Owner: Equatable {
        let session: UInt64
        let account: String?
    }

    /// The parts `target` still needs in this session.
    mutating func needed(for target: SetupPart?, session: UInt64, account: String?) -> Set<Part> {
        adopt(Owner(session: session, account: account))
        var wanted: Set<Part> = [.base]
        if target == .watched { wanted.insert(.watched) }
        return wanted.subtracting(done)
    }

    /// `parts` warmed in that session; one from an ended session counts for nothing.
    mutating func warmed(_ parts: Set<Part>, session: UInt64, account: String?) {
        guard owner == Owner(session: session, account: account) else { return }
        done.formUnion(parts)
    }

    private mutating func adopt(_ next: Owner) {
        guard owner != next else { return }
        owner = next
        done = []
    }
}
