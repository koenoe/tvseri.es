import SwiftUI

/// What a key shows: the web's states on white (Show · Remote, Key states;
/// `KeyButton.tsx`). The words for each (the label, the reason under it)
/// come with the key; this only decides the look.
enum RemoteKeyState: Equatable {
    /// At rest: the icon and label in rk-w80.
    case ready
    /// Checked (a toggle: favourites, watchlist) or latched (an action whose
    /// answer is showing: Watching again): ink, and the filled drawing where
    /// the glyph has one.
    case on
    /// Off, with its reason in the meta line: no fill, no edge, rk-w40; the
    /// reason stays rk-meta.
    case off
    /// Waiting for an answer: the spinner in the icon slot; a tap does
    /// nothing.
    case pending

    /// The icon's and the label's colour.
    var ink: Color {
        switch self {
        case .ready, .pending: .rkW80
        case .on: .rkText
        case .off: .rkW40
        }
    }
}
