import Core
import SwiftUI

/// The one overlay a landing shows (ACTION-AUDIT LA7): a decade's card from
/// its ranked list, through the shared host as every overlay: the bottom
/// card closed, a sheet held tall. Open wide the treemap draws the card
/// under the map, so it closes when the window turns wide.
enum LandingSheet: @MainActor DuoOverlay {
    case decade(Landing.LandscapeItem)

    var id: Int {
        switch self {
        case let .decade(item): item.id
        }
    }

    var wideForm: DuoWideForm { .none }

    var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
}
