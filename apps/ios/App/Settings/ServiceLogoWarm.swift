import Artwork
import Core
import SwiftUI

/// Brings a services answer's logos into memory before Settings shows them:
/// a logo drawn from memory paints at once, one still on the disk is read
/// and decoded on the main thread as it appears (`KFImage` loads the disk
/// synchronously), mid-way through Settings' entrance (11 Dec). Capped, so
/// a logo still to download never holds the answer back for long.
struct ServiceLogoWarm {
    let pose: Pose
    let displayScale: CGFloat

    /// The most logos a services answer shows before anything scrolls: the
    /// profile card's row (`ProfilePreviewCard`).
    static let shown = 6

    func callAsFunction(_ services: SettingsServices) async {
        await callAsFunction(logos: services.selected.map(\.logo))
    }

    /// Any page's logos, the first `shown` of them (Connected apps' cards).
    func callAsFunction(logos: [String]) async {
        let items = logos.prefix(Self.shown).compactMap { logo in
            Picture.address(logo, slot: .icon, pose: pose, displayScale: displayScale)
                .map { ArtworkWarmItem(url: $0, slot: .icon) }
        }
        await ArtworkCache.warm(items, displayScale: displayScale, timeout: .milliseconds(250))
    }
}
