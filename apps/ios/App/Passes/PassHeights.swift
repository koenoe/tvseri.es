import Observation
import SwiftUI

/// How tall each pass is, its one place: at rest in the stack, and what it
/// has more once open (`PassOpenedOnly`). The stack measures them; the rows
/// under it, an opened page and a pass on its way all read them here. One
/// observed object a pass, so only who draws that pass hears of it.
@MainActor
final class PassHeights {
    @Observable @MainActor
    final class Height {
        /// Nil until measured
        fileprivate(set) var resting: Double?
        fileprivate(set) var extra = 0.0

        /// The stand-in's before it's measured
        var atRest: Double { resting ?? PassHead.unmeasured }
        var opened: Double { atRest + extra }
    }

    private var all: [PassFace.ID: Height] = [:]
    /// One of them changed
    var onChange: () -> Void = {}

    subscript(_ id: PassFace.ID) -> Height {
        if let height = all[id] { return height }
        let height = Height()
        all[id] = height
        return height
    }

    func measured(resting: Double, of id: PassFace.ID) {
        guard self[id].resting != resting else { return }
        self[id].resting = resting
        onChange()
    }

    func measured(extra: Double, of id: PassFace.ID) {
        guard self[id].extra != extra else { return }
        self[id].extra = extra
        onChange()
    }
}
