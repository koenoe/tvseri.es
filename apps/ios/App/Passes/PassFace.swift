import SwiftUI

/// What a pass's head draws (spec §1.1): its service, colours and status
/// line, and what sits in its right slot. Built from the server's answer
/// (a card, the Plex pass); every word is the server's.
struct PassFace: Identifiable, Equatable {
    enum Slot: Equatable {
        case none
        /// Signed out, and this app can reconnect: "Connect again"
        case connect(String)
        /// Entries to settle on its page: "Review"
        case review(String)
        /// "Tell me" beside a first sync in the welcome, where the row that
        /// asks (`PushAskRow`) would be under the screen's edge
        case ask(PushAsk)
    }

    struct Status: Equatable {
        let line: String
        let dot: StatusDot.Kind
    }

    let id: String
    let name: String
    let logo: PassLogo
    let look: PassLook
    /// The status line, worded on this device's clock
    let status: Status
    /// What it says once opened, where that's something else
    var openedStatus: Status?
    var slot: Slot = .none
}

/// A pass's or row's logo: the provider's, from the answer, or a mark the
/// web draws inline (Plex), generated from its component
enum PassLogo: Equatable {
    case url(String)
    case mark(BrandMark)
}
