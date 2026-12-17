import SwiftUI

/// What a pass's head draws (spec §1.1): its service, colours and status
/// line, and what sits in its right slot. Built from the server's answer
/// (a card, the Plex pass); every word is the server's.
struct PassFace: Identifiable, Equatable {
    enum Slot: Equatable {
        case none
        /// "Connected": `caption` 600 on the pill's own colours
        case pill(String)
    }

    let id: String
    let name: String
    let logo: ConnectionHead.Logo
    let look: PassLook
    /// The status line, worded on this device's clock
    let status: String
    let dot: StatusDot.Kind
    var slot: Slot = .none
}

extension ConnectionHead.Logo: Equatable {
    static func == (lhs: Self, rhs: Self) -> Bool {
        switch (lhs, rhs) {
        case let (.url(a), .url(b)): a == b
        case let (.mark(a), .mark(b)): a == b
        default: false
        }
    }
}
