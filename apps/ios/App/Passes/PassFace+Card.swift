import Core
import SwiftUI

extension PassLook {
    init(_ colours: ConnectionCard.Colours) {
        self.init(brand: colours.brand, ground: colours.ground, lit: colours.lit, lit2: colours.lit2, pillFill: colours.pill.fill, pillInk: colours.pill.ink)
    }
}

extension PassFace {
    /// A connected card's pass. While its sign-in links (`linking`), the
    /// sign-in's own "Connecting Netflix…" and a hollow dot, no pill.
    init(card: ConnectionCard, now: Date, linking: Bool = false) {
        let linkingLine = linking ? card.signIn?.words.linking : nil
        self.init(
            id: card.id,
            name: card.name,
            logo: .url(card.logo),
            look: PassLook(card.colours),
            status: linkingLine ?? card.status.line(now: now),
            dot: linkingLine == nil ? StatusDot.Kind(pass: card.status.dot) : .hollow,
            slot: linkingLine == nil ? Self.slot(card) : PassFace.Slot.none
        )
    }
}

extension PassFace {
    /// The right slot (spec §1.1): Connect again for a signed-out pass this
    /// app can reconnect (it has the sign-in), else the pill
    private static func slot(_ card: ConnectionCard) -> Slot {
        if card.reconnect != nil, let connect = card.connect, card.signIn != nil { return .connect(connect) }
        return card.pill.map { Slot.pill($0.word) } ?? .none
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
            status: plex.status.line(now: now),
            dot: StatusDot.Kind(pass: plex.status.dot),
            slot: plex.pill.map { PassFace.Slot.pill($0.word) } ?? PassFace.Slot.none
        )
    }

    /// Plex's pass in a wallet: no service is called that
    static let plex = "plex"
}

/// What sits under a pass's head, by what the answer carries (spec §1.1):
/// a run under way shows the run; a first sync still to start, How far
/// back; a pass with plays, its last watched and week; a signed-out one,
/// how to reconnect; else the head alone.
enum PassZoneKind: Equatable {
    case issuing, scope, syncing, live, signedOut, headOnly

    init(card: ConnectionCard, linking: Bool) {
        self = if linking {
            .issuing
        } else if card.sync?.running != nil {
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
