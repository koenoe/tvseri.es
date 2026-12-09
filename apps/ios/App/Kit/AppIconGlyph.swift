import Core

extension AppIcon {
    /// The glyph of the icon the server names, at the meta line's 13 pt (the
    /// web's `GLYPH_BY_NAME`): every fact line draws its icons from here.
    /// One this build doesn't know draws its text without one.
    var glyph: Glyph? {
        switch self {
        case .calendar: .calendar13
        case .clock: .clock13
        case .flag: .flag13
        case .network: .network13
        case .onAir: .onAir13
        case .season: .season13
        case .tag: .tag13
        case .users: .users13
        case .variantBurst: .variantBurst13
        case .unknown: nil
        }
    }
}
