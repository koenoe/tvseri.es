import SwiftUI

/// The Remote's keys, one list for its three entrances: the ⋯ sheet
/// (`RemoteKeys`), and a long press on any series tile
/// (`seriesContextMenu`). The web's model (`components/remote/keys.ts`:
/// `bigKey`, `smallKeys`, `waitKey`, `stopKey`), in its order: the big key,
/// then history, favourites, watchlist, then the season and the series.
enum RemoteKey: Hashable {
    case watchedNext, history, favourites, watchlist

    /// Signed out, the web's tile Remote holds these four, each asking to
    /// sign in (`bigKey` with no next episode known, `smallKeys(null)`):
    /// the big key alone, then the small keys. Waiting and Stopped need
    /// something watched, so they never show signed out.
    static let signedOut: [[RemoteKey]] = [[.watchedNext], [.history, .favourites, .watchlist]]

    /// The key's label, as the web's (signed out the toggles read "Add").
    var title: LocalizedStringResource {
        switch self {
        case .watchedNext: .watchedNextEpisode
        case .history: .editWatchHistory
        case .favourites: .addToFavourites
        case .watchlist: .addToWatchlist
        }
    }

    /// In a menu an item that opens an editor ends in an ellipsis (HIG
    /// Menus): "Edit watch history…".
    var menuTitle: LocalizedStringResource {
        self == .history ? .editWatchHistoryMenu : title
    }

    /// The web's line icon (`SmallKeys.tsx` ICONS; the big key's eye).
    var glyph: Glyph {
        switch self {
        case .watchedNext: .eye20
        case .history: .history20
        case .favourites: .heart20
        case .watchlist: .bookmark20
        }
    }
}
