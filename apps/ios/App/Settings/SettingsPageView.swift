import Core
import SwiftUI

/// What a Settings page draws: pushed over the list (closed, held tall) or
/// beside it (open wide).
struct SettingsPageView: View {
    let page: SettingsNavigation.Page
    let episodes: Int?
    let onOpenLicence: (Acknowledgement) -> Void

    var body: some View {
        switch page {
        case .section(.yourData):
            YourDataView(episodes: episodes)
        case .section(.acknowledgements):
            AcknowledgementsView(onOpen: onOpenLicence)
        case let .licence(id):
            if let item = Acknowledgement.all.first(where: { $0.id == id }) {
                LicenceView(item: item)
            }
        }
    }
}
