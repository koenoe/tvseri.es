import Core
import SwiftUI

extension PassFace {
    /// A connected card's pass. While its sign-in links (`linking`), the
    /// sign-in's own "Connecting Netflix…" and a hollow dot, no button.
    /// With entries to review and nothing more pressing, the cue says so,
    /// `reviewLeft` once the member settled some; its page has To review
    /// right under it and says its status (`opened`). From Sync now's press
    /// (`starting`) it says what the answer will.
    init(card: ConnectionCard, now: Date, linking: Bool = false, starting: Bool = false, reviewLeft: Int? = nil, opened: Bool = false) {
        let busy: Status? = if linking, let line = card.signIn?.words.linking {
            Status(line: line, dot: .hollow)
        } else if starting {
            Status(line: String(localized: card.state == .on ? .syncStarting : .firstSyncStarting), dot: .running)
        } else {
            nil
        }
        let own = busy ?? Status(line: card.status.line(now: now), dot: StatusDot.Kind(pass: card.status.dot))
        let left = card.reviewCue?.line(left: reviewLeft ?? card.review, of: card.review)
        let cue = busy == nil && !opened ? left.map { Status(line: $0, dot: .review) } : nil
        self.init(
            id: card.id,
            name: card.name,
            logo: .url(card.logo),
            look: PassLook(card.colours),
            status: cue ?? own,
            openedStatus: cue == nil ? nil : own,
            slot: busy == nil ? Self.slot(card, reviews: left != nil) : PassFace.Slot.none
        )
    }
}

extension PassFace {
    /// A button only when the pass needs the member: Connect again for a
    /// signed-out one this app can reconnect (it has the sign-in), Review
    /// while the sync left something to settle
    private static func slot(_ card: ConnectionCard, reviews: Bool) -> Slot {
        if card.reconnect != nil, let connect = card.connect, card.signIn != nil { return .connect(connect) }
        return reviews ? card.reviewCue.map { Slot.review($0.button) } ?? .none : .none
    }
}

extension PassFace {
    /// Plex's pass, its mark generated from the web's `PlexLogo`
    init(plex: PlexCard, now: Date) {
        self.init(
            id: PassFace.plex,
            name: plex.name,
            logo: .mark(.plex),
            look: PassLook(plex.colours),
            status: Status(line: plex.status.line(now: now), dot: StatusDot.Kind(pass: plex.status.dot))
        )
    }

    /// Plex's pass in a stack: no service is called that
    static let plex = "plex"
}

/// What sits under a pass's head, by what the answer carries (spec §1.1):
/// the first run under way shows the run, a later one keeps the pass's
/// face; a first sync still to start, How far back; a pass with plays, its
/// last watched and week; a signed-out one, how to reconnect; else the head
/// alone.
enum PassZoneKind: Equatable {
    case issuing, scope, syncing, live, signedOut, headOnly

    init(card: ConnectionCard, linking: Bool) {
        self = if linking {
            .issuing
        } else if card.sync?.running != nil, card.lastWatched == nil {
            .syncing
        } else if card.scope != nil, card.syncNow != nil, card.sync?.last == nil {
            .scope
        } else if card.reconnect != nil {
            // Before live: a signed-out pass still has its last watched,
            // and must say why first
            .signedOut
        } else if card.lastWatched != nil || card.week != nil {
            .live
        } else {
            .headOnly
        }
    }
}
